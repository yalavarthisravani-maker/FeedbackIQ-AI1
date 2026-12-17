import asyncio
import json
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os
from dotenv import load_dotenv
from groq import Groq
from hindsight_client import Hindsight

load_dotenv()

client = Groq(
    api_key=os.getenv("GROQ_API_KEY")
)
hindsight = None
BANK_ID = "feedbackiq-customers"
app = FastAPI(
    title="FeedbackIQ AI",
    description="Customer Feedback Intelligence Backend",
    version="1.0.0"
)
@app.on_event("startup")
async def startup_event():
    global hindsight

    hindsight = Hindsight(
        base_url=os.getenv("HINDSIGHT_BASE_URL"),
        api_key=os.getenv("HINDSIGHT_API_KEY")
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

feedback_list = []
analysis_records = []

class FeedbackInput(BaseModel):
    text: str

@app.get("/")
def home():
    return {
        "message": "FeedbackIQ AI Backend is running"
    }

@app.get("/health")
def health():
    return {
        "status": "healthy"
    }

@app.post("/feedback")
def add_feedback(feedback: FeedbackInput):
    new_item = {
        "id": len(feedback_list) + 1,
        "text": feedback.text,
        "sentiment": "Pending"
    }

    feedback_list.append(new_item)
    try:
        hindsight.retain(
            bank_id=BANK_ID,
            content=f"Customer feedback: {feedback.text}",
            context="Customer feedback submitted to FeedbackIQ AI."
        )
        memory_status = "saved"
    except Exception as e:
        memory_status = f"failed: {str(e)}"

    return {
        "message": "Feedback added successfully",
        "feedback": new_item,
        "memory_status": memory_status
    }

@app.get("/feedback")
def get_feedback():
    return feedback_list
@app.post("/analyze")
def analyze_feedback(feedback: FeedbackInput):
    try:
        response = client.chat.completions.create(
            model="openai/gpt-oss-120b",
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Analyze customer feedback. "
                        "Your first line MUST be exactly one of these: "
                        "Sentiment: Positive, Sentiment: Negative, "
                        "or Sentiment: Neutral. "
                        "Then provide Main Theme and Explanation."
                    )
                },
                {
                    "role": "user",
                    "content": feedback.text
                }
            ],
            temperature=0.2
        )

        analysis = response.choices[0].message.content.strip()
        first_line = analysis.splitlines()[0].lower()

        sentiment = "Pending"

        if "positive" in first_line:
            sentiment = "Positive"
        elif "negative" in first_line:
            sentiment = "Negative"
        elif "neutral" in first_line:
            sentiment = "Neutral"

        # Update the matching feedback record
        for item in feedback_list:
            if item["text"] == feedback.text:
                item["sentiment"] = sentiment
                item["analysis"] = analysis
                break

        hindsight.retain(
            bank_id=BANK_ID,
            content=(
                f"Customer feedback: {feedback.text}. "
                f"Sentiment: {sentiment}. "
                f"Analysis: {analysis}"
            ),
            context="Customer feedback analysis",
            metadata={"source": "FeedbackIQ"}
        )
        return {
            "feedback": feedback.text,
            "sentiment": sentiment,
            "analysis": analysis
        }

    except Exception as e:
        return {"error": str(e)}
@app.post("/setup-memory")
def setup_memory():
    try:
        bank = hindsight.create_bank(
            bank_id=BANK_ID,
            name="FeedbackIQ Customer Feedback",
            background="Stores customer feedback, complaints, product issues, and improvements over time."
        )

        return {
            "message": "FeedbackIQ memory bank created successfully",
            "bank_id": bank.bank_id
        }

    except Exception as e:
        return {"error": str(e)}
@app.get("/memory")
async def get_memory():
    try:
        memories = await hindsight.arecall(
            bank_id=BANK_ID,
            query="customer feedback, recurring complaints, payment issues, and product improvements"
        )

        clean_memories = []
        seen = set()

        for item in memories.results:
            text = item.text.strip()

            # Remove extra date and user metadata
            text = text.split(" | When:")[0].strip()

            # Avoid duplicate memories
            key = text.lower()

            if text and key not in seen:
                seen.add(key)
                clean_memories.append(text)

        return {
            "message": "FeedbackIQ AI memory retrieved successfully",
            "total_memories": len(clean_memories),
            "memories": clean_memories[:5]
        }

    except Exception as e:
        return {"error": str(e)}
@app.get("/themes")
def get_themes():
    themes = {}

    for item in feedback_list:
        theme = item.get("theme", "General Feedback")
        themes[theme] = themes.get(theme, 0) + 1

    return [
        {"theme": name, "count": count}
        for name, count in themes.items()
    ]

@app.get("/recurring-complaints")
async def get_recurring_complaints():
    try:
        memories = await hindsight.arecall(
            bank_id=BANK_ID,
            query="recurring customer complaints, mobile app crashes, payment failures, login problems, and performance issues"
        )

        issues = {
            "Payment failures": {
                "keywords": ["payment", "transaction", "purchase"],
                "count": 0,
                "recommendation": "Investigate payment processing and transaction reliability."
            },
            "App crashes": {
                "keywords": ["crash", "crashes", "freezes"],
                "count": 0,
                "recommendation": "Investigate app stability and fix crash-related bugs."
            },
            "Performance issues": {
                "keywords": ["slow", "loading", "performance"],
                "count": 0,
                "recommendation": "Optimize application speed and loading performance."
            },
            "Login issues": {
                "keywords": ["login", "sign in", "password"],
                "count": 0,
                "recommendation": "Review the login and authentication process."
            }
        }

        for item in memories.results:
            text = item.text.lower()

            for issue, details in issues.items():
                if any(word in text for word in details["keywords"]):
                    details["count"] += 1

        results = []

        for issue, details in issues.items():
            if details["count"] > 0:
                count = details["count"]

                severity = (
                    "High" if count >= 3
                    else "Medium" if count == 2
                    else "Low"
                )

                results.append({
                    "issue": issue,
                    "matching_memories": count,
                    "severity": severity,
                    "recommendation": details["recommendation"]
                })

        results.sort(
            key=lambda item: item["matching_memories"],
            reverse=True
        )

        return {
            "message": "Recurring complaints analyzed successfully",
            "complaints": results
        }

    except Exception as e:
        return {"error": str(e)}
@app.post("/analyze-feedback")
async def analyze_feedback(data: dict):
    try:
        feedback_text = data.get("text", "").strip()

        if not feedback_text:
            return {"error": "Please enter customer feedback"}

        response = client.chat.completions.create(
            model="openai/gpt-oss-20b",
            messages=[
                {
                    "role": "system",
                    "content": """
                    You are a customer feedback analysis assistant.
                    Analyze the feedback and return:
                    1. Sentiment: Positive, Negative, or Neutral
                    2. Theme: A short category such as Payments,
                       Performance, UI, or Customer Support
                    3. Summary: A short explanation
                    4. Priority: High, Medium, or Low

                    Return only valid JSON with these keys:
                    sentiment, theme, summary, priority.
                    """
                },
                {
                    "role": "user",
                    "content": feedback_text
                }
            ],
            temperature=0.2
        )

        raw_content = response.choices[0].message.content

        if not raw_content or not raw_content.strip():
            raise ValueError("Groq returned an empty response. Please try again.")

        raw_content = raw_content.strip()

        if raw_content.startswith("```"):
            raw_content = raw_content.replace("```json", "").replace("```", "").strip()

        result = json.loads(raw_content)

        required_keys = ["sentiment", "theme", "summary", "priority"]

        for key in required_keys:
            if key not in result:
                raise ValueError(f"Groq response is missing: {key}")

        analysis_records.append({
            "feedback": feedback_text,
            "sentiment": result["sentiment"].capitalize(),
            "theme": result["theme"],
            "summary": result["summary"],
            "priority": result["priority"].capitalize()
        })

        memory_status = "saved"
       

    except Exception as e:
        return {"error": f"Groq analysis failed: {str(e)}"}

    try:
        await hindsight.aretain(
    bank_id=BANK_ID,
    content=(
        f"Customer feedback: {feedback_text}. "
        f"Sentiment: {result.get('sentiment')}. "
        f"Theme: {result.get('theme')}. "
        f"Summary: {result.get('summary')}. "
        f"Priority: {result.get('priority')}."
    ),
    context="Analyzed customer feedback stored by FeedbackIQ AI."
)
        memory_status = "saved"

    except Exception as memory_error:
        memory_status = f"failed: {str(memory_error)}"

    return {
        "message": "Feedback analyzed successfully",
        "analysis": result,
        "memory_status": memory_status
    }
@app.get("/insights")
async def get_insights():
    try:
        # Retrieve relevant customer feedback from Hindsight
        memories = await hindsight.arecall(
            bank_id=BANK_ID,
            query="Recurring customer complaints, repeated problems, payment failures, and product issues"
        )

        memory_text = "\n".join(
            item.text for item in memories.results
        )

        if not memory_text.strip():
            return {"message": "No customer memories available yet."}

        # Ask Groq to identify patterns
        response = await asyncio.to_thread(
            client.chat.completions.create,
            model="openai/gpt-oss-20b",
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are a customer feedback intelligence analyst. "
                        "Analyze the memories and return a concise report with "
                        "recurring_issues, overall_sentiment, priority, and "
                        "recommendation. Return valid JSON only."
                    )
                },
                {
                    "role": "user",
                    "content": f"Analyze these customer memories:\n{memory_text}"
                }
            ],
            temperature=0.2
        )

        result = json.loads(response.choices[0].message.content)

        return {
            "message": "AI insights generated successfully",
            "insights": result
        }

    except Exception as e:
        return {"error": str(e)}

@app.get("/analytics")
def get_analytics():
    sentiment_counts = {
        "Positive": 0,
        "Negative": 0,
        "Neutral": 0
    }

    theme_counts = {}
    priority_counts = {
        "High": 0,
        "Medium": 0,
        "Low": 0
    }

    for item in analysis_records:
        sentiment = item["sentiment"]
        theme = item["theme"]
        priority = item["priority"]

        if sentiment in sentiment_counts:
            sentiment_counts[sentiment] += 1

        theme_counts[theme] = theme_counts.get(theme, 0) + 1

        if priority in priority_counts:
            priority_counts[priority] += 1

    return {
        "total_feedback": len(analysis_records),
        "sentiment_counts": sentiment_counts,
        "theme_counts": theme_counts,
        "priority_counts": priority_counts
    }