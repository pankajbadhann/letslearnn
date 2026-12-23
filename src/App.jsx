import { useEffect, useMemo, useState } from "react";
import "./App.css";

// ======================================
// QUESTION FILE DATABASE
// Add or remove files in this list.
// ======================================

const questionFiles = [
  // ASSIGNMENTS (1–10)
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `assignment-${i + 1}`,
    title: `Assignment ${i + 1}`,
    category: "Assignments",
    file: `/assignments/assignment-${i + 1}.txt`,
  })),

  // NEW ASSIGNMENTS (N1–N8)
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `new-assignment-${i + 1}`,
    title: `New Assignment ${i + 1}`,
    category: "New Assignments",
    file: `/new-assignments/new-assignment-${i + 1}.txt`,
  })),

  // CHAPTERS 1–12 (TWO PARTS)
  ...Array.from({ length: 12 }, (_, i) => {
    const chapter = i + 1;

    return [1, 2].map((part) => ({
      id: `chapter-${chapter}-part-${part}`,
      title: `Chapter ${chapter} - Part ${part}`,
      category: "Chapters",
      file: `/chapters/chapter-${chapter}-part-${part}.txt`,
    }));
  }).flat(),

  // CHAPTERS 13–17 (SINGLE PART)
  ...Array.from({ length: 5 }, (_, i) => {
    const chapter = i + 13;

    return {
      id: `chapter-${chapter}`,
      title: `Chapter ${chapter}`,
      category: "Chapters",
      file: `/chapters/chapter-${chapter}.txt`,
    };
  }),

  // CHAPTERS 18–20 (TWO PARTS)
  ...Array.from({ length: 3 }, (_, i) => {
    const chapter = i + 18;

    return [1, 2].map((part) => ({
      id: `chapter-${chapter}-part-${part}`,
      title: `Chapter ${chapter} - Part ${part}`,
      category: "Chapters",
      file: `/chapters/chapter-${chapter}-part-${part}.txt`,
    }));
  }).flat(),
];

// ======================================
// TXT FILE PARSER
// ======================================

function parseQuestions(data) {
  const lines = data.replace(/^\uFEFF/, "").split(/\r?\n/);

  let questions = [];
  let current = null;

  function save() {
    if (current?.text && current.options.length) {
      questions.push(current);
    }
    current = null;
  }

  for (const raw of lines) {
    const line = raw.trim();

    if (!line) continue;

    const qm = line.match(/^(?:Q(?:uestion)?\s*)?(\d+)(?:\s+of\s+\d+)?[.):\-]?\s+(.+)$/i);

    if (qm) {
      save();

      current = {
        number: qm[1],
        text: qm[2],
        options: [],
        answer: null,
      };

      continue;
    }

    if (!current) continue;

    const am = line.match(/^(?:Correct\s*)?Answer\s*:\s*([A-D])\b/i);

    if (am) {
      current.answer = am[1].toUpperCase();
      continue;
    }

    const om = line.match(/^([A-D])[).:\-]\s*(.+)$/i);

    if (om) {
      current.options.push({
        letter: om[1].toUpperCase(),
        text: om[2],
      });

      continue;
    }

    if (current.options.length) {
      current.options[current.options.length - 1].text += " " + line;
    } else {
      current.text += " " + line;
    }
  }

  save();

  return questions.map((q, i) => ({
    ...q,
    id: i,
  }));
}

// ======================================
// MAIN REACT APP
// ======================================

export default function App() {
  const [activeCategory, setActiveCategory] = useState("Assignments");

  const [activeFile, setActiveFile] = useState(null);

  const [questions, setQuestions] = useState([]);

  const [search, setSearch] = useState("");

  const [index, setIndex] = useState(0);

  const [revealed, setRevealed] = useState([]);

  const [selected, setSelected] = useState({});

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [revisionMode, setRevisionMode] = useState(false);

  const [jumpNumber, setJumpNumber] = useState("");

  // FILE LIST FILTER

  const visibleFiles = questionFiles.filter(
    (f) => f.category === activeCategory,
  );

  // LOAD SELECTED TXT FILE

  async function loadFile(file) {
    setActiveFile(file);
    setLoading(true);
    setError("");
    setQuestions([]);
    setRevealed([]);
    setSelected({});
    setSearch("");
    setIndex(0);

    try {
      const response = await fetch(file.file);

      if (!response.ok) {
        throw new Error(`File not found: ${file.file}`);
      }

      const text = await response.text();

      const parsed = parseQuestions(text);

      if (!parsed.length) {
        throw new Error("No valid questions found in this file.");
      }

      setQuestions(parsed);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // FILTER QUESTIONS

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      const content = q.text + " " + q.options.map((o) => o.text).join(" ");

      return content.toLowerCase().includes(search.toLowerCase());
    });
  }, [questions, search]);

  const question = filtered[index];

  // RESET INDEX WHEN SEARCH CHANGES

  useEffect(() => {
    setIndex(0);
  }, [search]);

  // REVEAL ANSWER

  function revealAnswer() {
    if (!question) return;

    setRevealed((old) =>
      old.includes(question.id) ? old : [...old, question.id],
    );
  }

  // RESET PROGRESS

  function resetProgress() {
    if (window.confirm("Reset this file's progress?")) {
      setRevealed([]);
      setSelected({});
    }
  }

  const progress = questions.length
    ? Math.round((revealed.length / questions.length) * 100)
    : 0;

  useEffect(() => {
    function handleQuickJump(e) {
      // Ignore keyboard shortcuts while typing in search/input fields
      if (
        ["INPUT", "TEXTAREA"].includes(e.target.tagName) ||
        e.target.isContentEditable
      ) {
        return;
      }

      // Enter: Jump to entered question
      if (e.key === "Enter" && jumpNumber !== "") {
        const number = Number(jumpNumber);

        const targetIndex = filtered.findIndex(
          (q) => Number(q.number) === number,
        );

        if (targetIndex !== -1) {
          setIndex(targetIndex);
          setJumpNumber("");
        }

        return;
      }

      // Escape: Clear number
      if (e.key === "Escape") {
        setJumpNumber("");
        return;
      }

      // Number keys: Build question number
      if (/^[0-9]$/.test(e.key)) {
        setJumpNumber((old) => {
          const next = old + e.key;
          return next.slice(0, 4);
        });
      }

      // Backspace: Remove last digit
      if (e.key === "Backspace") {
        setJumpNumber((old) => old.slice(0, -1));
      }
    }

    window.addEventListener("keydown", handleQuickJump);

    return () => {
      window.removeEventListener("keydown", handleQuickJump);
    };
  }, [jumpNumber, filtered]);

  return (
    <div className="app">
      {/* TOP CATEGORY BAR */}
      <div className="topbar">
        <div className="brand">
          <div className="logo">M</div>
          <div>
            <h2>MCQ Master</h2>
            <span>Banking & DRA Preparation</span>
          </div>
        </div>

        <div className="category-tabs">
          <button
            className={activeCategory === "New Assignments" ? "active" : ""}
            onClick={() => {
              setActiveCategory("New Assignments");
              setActiveFile(null);
              setQuestions([]);
              setError("");
            }}
          >
            ✏️ New Assignments
          </button>   
          <button
            className={activeCategory === "Assignments" ? "active" : ""}
            onClick={() => {
              setActiveCategory("Assignments");
              setActiveFile(null);
              setQuestions([]);
              setError("");
            }}
          >
            📚 Assignments
          </button>

          <button
            className={activeCategory === "Chapters" ? "active" : ""}
            onClick={() => {
              setActiveCategory("Chapters");
              setActiveFile(null);
              setQuestions([]);
              setError("");
            }}
          >
            📖 Chapters
          </button>
        </div>
        <button
          className={`revision-btn ${revisionMode ? "active" : ""}`}
          onClick={() => setRevisionMode((prev) => !prev)}
        >
          {revisionMode ? "✓ Revision ON" : "📖 Revision Mode"}
        </button>
        <button className="reset-btn" onClick={resetProgress}>
          ↻ Reset
        </button>
      </div>

      {/* MAIN LAYOUT */}
      <div className="layout">
        {/* SIDEBAR */}
        <aside className="sidebar">
          <div className="sidebar-heading">
            {activeCategory === "Assignments" ? "ASSIGNMENTS" : "CHAPTERS"}
          </div>

          <div className="file-list">
            {visibleFiles.map((file) => (
              <button
                key={file.id}
                className={activeFile?.id === file.id ? "active" : ""}
                onClick={() => loadFile(file)}
              >
                <span>📄 {file.title}</span>
                <span>›</span>
              </button>
            ))}
          </div>
        </aside>

        {/* CONTENT */}
        <main className="content">
          {!activeFile && !loading && (
            <div className="empty">
              <div style={{ fontSize: 50 }}>📚</div>
              <h2>Select an Assignment or Chapter</h2>
              <p>Select a file from the left panel to start practicing.</p>
            </div>
          )}

          {loading && (
            <div className="empty">
              <h2>Loading Questions...</h2>
            </div>
          )}

          {error && (
            <div className="empty error">
              <h2>Unable to Load File</h2>
              <p>{error}</p>
            </div>
          )}

          {!loading && !error && activeFile && questions.length > 0 && (
            <>
              {/* QUESTION TOOLBAR */}

              <div className="toolbar">
                <div>
                  <h2>{activeFile.title}</h2>
                  <span>{filtered.length} Questions</span>
                </div>

                <div className="toolbar-right">
                  <div className="mini-progress">
                    <div className="mini-progress-info">
                      <span>Reviewed</span>
                      <b>
                        {Math.round(
                          (revealed.length / (questions.length || 1)) * 100,
                        )}
                        %
                      </b>
                    </div>

                    <div className="mini-progress-track">
                      <div
                        style={{
                          width: `${
                            (revealed.length / (questions.length || 1)) * 100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="quick-jump">
                    <span>GO TO</span>

                    <input
                      type="number"
                      placeholder="Q. No."
                      value={jumpNumber}
                      onChange={(e) => setJumpNumber(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          const targetIndex = filtered.findIndex(
                            (q) => Number(q.number) === Number(jumpNumber),
                          );

                          if (targetIndex !== -1) {
                            setIndex(targetIndex);
                            setJumpNumber("");
                          }
                        }
                      }}
                    />
                  </div>
                  <input
                    placeholder="🔍 Search questions..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              {!question ? (
                <div className="empty">No questions found.</div>
              ) : (
                <>
                  {/* QUESTION POSITION */}
                  <div className="question-meta">
                    <span>{activeFile.title}</span>
                    <span>
                      Question {index + 1} of {filtered.length}
                    </span>
                  </div>

                  {/* QUESTION CARD */}

                  <section className="question-card">
                    <h2>
                      Q{question.number}. {question.text}
                    </h2>

                    {revisionMode ? (
                      <p className="hint">
                        Revision Mode: Correct answer is highlighted.
                      </p>
                    ) : (
                      <p className="hint">
                        Double-click a question or option to reveal the answer.
                      </p>
                    )}

                    <div className="options">
                      {question.options.map((option) => {
                        const done = revealed.includes(question.id);

                        const correct = revisionMode
                          ? option.letter === question.answer
                          : done && option.letter === question.answer;

                        const wrong =
                          !revisionMode &&
                          done &&
                          selected[question.id] === option.letter &&
                          option.letter !== question.answer;

                        return (
                          <button
                            key={option.letter}
                            className={[
                              "option",
                              correct ? "correct" : "",
                              wrong ? "wrong" : "",
                            ].join(" ")}
                            onClick={() => {
                              if (!done && !revisionMode) {
                                setSelected((old) => ({
                                  ...old,
                                  [question.id]: option.letter,
                                }));
                              }
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              if (!revisionMode) revealAnswer();
                            }}
                          >
                            <b>{option.letter}</b>
                            <span>{option.text}</span>
                            {correct && (
                              <span className="correct-label">✓ Correct</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {(revisionMode || revealed.includes(question.id)) && (
                      <div className="answer">
                        ✓ Correct Answer: {question.answer || "Not provided"}
                      </div>
                    )}
                  </section>

                  {/* BOTTOM NAVIGATION */}
                  <div className="navigation">
                    <button
                      disabled={index === 0}
                      onClick={() => setIndex((i) => i - 1)}
                    >
                      ← Previous
                    </button>

                    <button
                      disabled={index === filtered.length - 1}
                      onClick={() => setIndex((i) => i + 1)}
                    >
                      Next Question →
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function Stat({ title, value }) {
  return (
    <div className="stat">
      <p>{title}</p>
      <h2>{value}</h2>
    </div>
  );
}
