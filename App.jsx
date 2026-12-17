import { useEffect, useState } from "react";
import "./App.css";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend
} from "recharts";

const API = "http://127.0.0.1:8000";

function App() {
  const [feedback, setFeedback] = useState("");
  const [memories, setMemories] = useState([]);
  const [insights, setInsights] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [complaints, setComplaints] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const [
        memoryResponse,
        insightsResponse,
        complaintsResponse,
        analyticsResponse
      ] = await Promise.all([
        fetch(`${API}/memory`),
        fetch(`${API}/insights`),
        fetch(`${API}/recurring-complaints`),
        fetch(`${API}/analytics`)
      ]);

      const memoryData = await memoryResponse.json();
      const insightsData = await insightsResponse.json();
      const complaintsData = await complaintsResponse.json();
      const analyticsData = await analyticsResponse.json();

      if (!memoryResponse.ok) {
        throw new Error("Could not load Hindsight memories.");
      }

      if (memoryData.error) {
        throw new Error(memoryData.error);
      }

      setMemories(memoryData.memories || []);
      setComplaints(complaintsData.complaints || []);
      setAnalytics(analyticsData);
      setInsights(
        insightsData.error
          ? null
          : insightsData.insights || null
      );
    } catch (err) {
      setError(err.message || "Could not connect to the backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function analyzeFeedback(event) {
    event.preventDefault();

    if (!feedback.trim()) {
      setError("Please enter customer feedback first.");
      return;
    }

    setSubmitting(true);
    setError("");
    setAnalysis(null);

    try {
      const response = await fetch(`${API}/analyze-feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ text: feedback })
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Feedback analysis failed.");
      }

      setAnalysis(data);
      setFeedback("");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  const result = analysis?.analysis || {};
  const latestInsight = insights?.recurring_issues?.[0];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">F</div>
          <div>
            <h2>FeedbackIQ</h2>
            <span>AI Intelligence</span>
          </div>
        </div>

        <nav>
          <a className="nav-link active" href="#overview">▦ Dashboard</a>
          <a className="nav-link" href="#analyze">✦ Analyze Feedback</a>
          <a className="nav-link" href="#insights">◉ AI Insights</a>
          <a className="nav-link" href="#memory">◷ Hindsight Memory</a>
        </nav>

        <div className="sidebar-bottom">
          <span className="online-dot"></span>
          Hindsight connected
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">CUSTOMER INTELLIGENCE</p>
            <h1>Feedback Dashboard</h1>
            <p className="subheading">
              Understand customers. Remember patterns. Make better decisions.
            </p>
          </div>
          <button className="refresh-button" onClick={loadDashboard}>
            ↻ Refresh
          </button>
        </header>

        {error && <div className="error-message">{error}</div>}

        <section className="stats-grid" id="overview">
          <div className="stat-card">
            <span className="stat-label">Remembered feedback</span>
            <strong>{loading ? "..." : memories.length}</strong>
            <span className="stat-note">Stored in Hindsight</span>
          </div>

          <div className="stat-card">
            <span className="stat-label">Memory status</span>
            <strong className="green-text">
              {loading ? "Loading" : error ? "Check connection" : "Active"}
            </strong>
            <span className="stat-note">Long-term AI memory</span>
          </div>

          <div className="stat-card">
            <span className="stat-label">Latest sentiment</span>
            <strong>{result.sentiment || "—"}</strong>
            <span className="stat-note">Most recent analysis</span>
          </div>

          <div className="stat-card">
            <span className="stat-label">Latest priority</span>
            <strong>{result.priority || "—"}</strong>
            <span className="stat-note">Based on latest feedback</span>
          </div>
        </section>

        <section className="content-grid">
          <div className="panel analyze-panel" id="analyze">
            <div className="section-heading">
              <div>
                <p className="eyebrow">GROQ AI POWERED</p>
                <h2>Analyze customer feedback</h2>
              </div>
              <span className="sparkle">✦</span>
            </div>

            <p className="panel-description">
              Enter a customer complaint or review. AI will identify its
              sentiment, theme, summary, and priority, then save it to memory.
            </p>

            <form onSubmit={analyzeFeedback}>
              <label htmlFor="feedback">Customer feedback</label>
              <textarea
                id="feedback"
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                placeholder="Example: The mobile app crashes whenever I try to make a payment..."
                rows="5"
              />
              <button
                className="primary-button"
                type="submit"
                disabled={submitting}
              >
                {submitting ? "Analyzing..." : "✦ Analyze feedback"}
              </button>
            </form>

            {analysis && (
              <div className="analysis-result">
                <h3>Analysis result</h3>
                <div className="result-row">
                  <span>Sentiment</span>
                  <strong>{result.sentiment || "Not available"}</strong>
                </div>
                <div className="result-row">
                  <span>Theme</span>
                  <strong>{result.theme || "Not available"}</strong>
                </div>
                <div className="result-row">
                  <span>Priority</span>
                  <strong>{result.priority || "Not available"}</strong>
                </div>
                <p>{result.summary || "No summary returned."}</p>
                <small>Hindsight memory: {analysis.memory_status || "Unknown"}</small>
              </div>
            )}
          </div>

          <div className="panel insights-panel" id="insights">
            <div className="section-heading">
              <div>
                <p className="eyebrow">PATTERN DETECTION</p>
                <h2>AI-generated insights</h2>
              </div>
              <span className="insight-icon">◈</span>
            </div>

            {loading ? (
              <p className="muted">Loading insights...</p>
            ) : insights?.error ? (
              <p className="muted">{insights.error}</p>
            ) : insights ? (
              <>
                <div className="insight-highlight">
                  <span>Overall sentiment</span>
                  <strong>{insights.overall_sentiment || "Not available"}</strong>
                </div>

                <div className="insight-highlight">
                  <span>Priority</span>
                  <strong>{insights.priority || "Not available"}</strong>
                </div>

                <h3>Recurring issues</h3>
                {Array.isArray(insights.recurring_issues) &&
                insights.recurring_issues.length > 0 ? (
                  <ul className="issue-list">
                    {insights.recurring_issues.map((issue, index) => (
                      <li key={index}>{issue}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">
                    {latestInsight || "No recurring issues identified yet."}
                  </p>
                )}

                <h3>Recommendation</h3>
                <p className="recommendation">
                  {insights.recommendation || "No recommendation available yet."}
                </p>
              </>
            ) : (
              <p className="muted">
                Insights will appear after customer feedback is remembered.
              </p>
            )}
          </div>
        </section>

        <section className="panel memory-panel" id="analytics">
          <div className="section-heading">
            <div>
              <p className="eyebrow">FEEDBACK ANALYTICS</p>
              <h2>Customer Feedback Overview</h2>
            </div>
          </div>

          {!analytics ? (
            <p className="muted">Analytics are not available yet.</p>
          ) : (
            <>
              <h3>Total Feedback: {analytics.total_feedback ?? 0}</h3>

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "24px",
                marginTop: "20px"
              }}>
                <div className="panel">
                  <h3>Sentiment Distribution</h3>
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie
                        data={Object.entries(analytics.sentiment_counts || {}).map(
                          ([name, value]) => ({ name, value })
                        )}
                        dataKey="value"
                        nameKey="name"
                        outerRadius={85}
                        label
                      >
                        {Object.keys(analytics.sentiment_counts || {}).map(
                          (name, index) => (
                            <Cell
                              key={name}
                              fill={["#16a34a", "#ef4444", "#64748b"][index % 3]}
                            />
                          )
                        )}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="panel">
                  <h3>Feedback Themes</h3>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                     data={Object.entries(analytics.theme_counts || {}).map(
                       ([name, value]) => ({ name, value })
                     )}
                    >
                     <XAxis dataKey="name" />
                     <YAxis allowDecimals={false} />
                     <Tooltip />
                     <Bar dataKey="value" fill="#6554d9" />
                   </BarChart>
                 </ResponsiveContainer>
               </div>

               <div className="panel">
                 <h3>Priority Distribution</h3>
                 <ResponsiveContainer width="100%" height={260}>
                   <BarChart
                     data={Object.entries(analytics.priority_counts || {}).map(
                       ([name, value]) => ({ name, value })
                     )}
                   >
                     <XAxis dataKey="name" />
                     <YAxis allowDecimals={false} />
                     <Tooltip />
                     <Bar dataKey="value" fill="#e89b45" />
                   </BarChart>
                 </ResponsiveContainer>
               </div>
             </div>
           </>
         )}
        </section>

        <section className="panel memory-panel" id="complaints">
          <div className="section-heading">
            <div>
              <p className="eyebrow">HINDSIGHT PATTERN DETECTION</p>
              <h2>Recurring Customer Complaints</h2>
            </div>
            <span className="memory-count">
              {complaints.length} issues detected
            </span>
          </div>

          {complaints.length === 0 ? (
            <p className="muted">No recurring complaints detected yet.</p>
          ) : (
            <div className="memory-list">
              {complaints.map((item, index) => (
                <article className="memory-item" key={index}>
                  <div>
                    <h3>{item.issue}</h3>
                    <p>
                      Matching memories: {item.matching_memories}
                    </p>
                    <p>{item.recommendation}</p>
                  </div>
                  <span className="saved-label">
                    {item.severity} Priority
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel memory-panel" id="memory">
          <div className="section-heading">
            <div>
              <p className="eyebrow">HINDSIGHT LONG-TERM MEMORY</p>
              <h2>Remembered customer feedback</h2>
            </div>
            <span className="memory-count">{memories.length} memories</span>
          </div>

          {loading ? (
            <p className="muted">Loading memories...</p>
          ) : memories.length === 0 ? (
            <p className="muted">No memories found yet. Analyze feedback to get started.</p>
          ) : (
            <div className="memory-list">
              {memories.map((memory, index) => (
                <article className="memory-item" key={index}>
                  <span className="memory-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p>{typeof memory === "string" ? memory : JSON.stringify(memory)}</p>
                  <span className="saved-label">Saved</span>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer>
          FeedbackIQ AI · Powered by Groq and Hindsight
        </footer>
      </main>
    </div>
  );
}

export default App;