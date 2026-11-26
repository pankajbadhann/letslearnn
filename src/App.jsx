
import { useEffect, useMemo, useState } from "react";
import "./App.css";

// ======================================
// QUESTION FILE DATABASE
// Add or remove files in this list.
// ======================================

const questionFiles = [
  // ASSIGNMENTS
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `assignment-${i + 1}`,
    title: `Assignment ${i + 1}`,
    category: "Assignments",
    file: `/assignments/assignment-${i + 1}.txt`
  })),

  // CHAPTERS
  ...Array.from({ length: 20 }, (_, i) => {
    const chapter = i + 1;

    return {
      id: `chapter-${chapter}-part-1`,
      title: `Chapter ${chapter} - Part 1`,
      category: "Chapters",
      file: `/chapters/chapter-${chapter}-part-1.txt`
    };
  }),

  // Add second parts only for chapters that have them.
  {
    id: "chapter-1-part-2",
    title: "Chapter 1 - Part 2",
    category: "Chapters",
    file: "/chapters/chapter-1-part-2.txt"
  },

  // Example of a single-part 40-question chapter:
  {
    id: "chapter-2",
    title: "Chapter 2",
    category: "Chapters",
    file: "/chapters/chapter-2.txt"
  }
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

    const qm = line.match(
      /^(?:Q(?:uestion)?\s*)?(\d+)[.):\-]\s*(.+)$/i
    );

    if (qm) {
      save();

      current = {
        number: qm[1],
        text: qm[2],
        options: [],
        answer: null
      };

      continue;
    }

    if (!current) continue;

    const am = line.match(
      /^(?:Correct\s*)?Answer\s*:\s*([A-D])\b/i
    );

    if (am) {
      current.answer = am[1].toUpperCase();
      continue;
    }

    const om = line.match(/^([A-D])[).:\-]\s*(.+)$/i);

    if (om) {
      current.options.push({
        letter: om[1].toUpperCase(),
        text: om[2]
      });

      continue;
    }

    if (current.options.length) {
      current.options[current.options.length - 1].text +=
        " " + line;
    } else {
      current.text += " " + line;
    }
  }

  save();

  return questions.map((q, i) => ({
    ...q,
    id: i
  }));
}

// ======================================
// MAIN REACT APP
// ======================================

export default function App() {
  const [activeCategory, setActiveCategory] =
    useState("Assignments");

  const [activeFile, setActiveFile] = useState(null);

  const [questions, setQuestions] = useState([]);

  const [search, setSearch] = useState("");

  const [index, setIndex] = useState(0);

  const [revealed, setRevealed] = useState([]);

  const [selected, setSelected] = useState({});

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  // FILE LIST FILTER

  const visibleFiles = questionFiles.filter(
    f => f.category === activeCategory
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
    return questions.filter(q => {
      const content =
        q.text + " " + q.options.map(o => o.text).join(" ");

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

    setRevealed(old =>
      old.includes(question.id)
        ? old
        : [...old, question.id]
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
    ? Math.round(revealed.length / questions.length * 100)
    : 0;

  return (
    <div className="app">

      {/* HEADER */}

      <header className="header">
        <div className="brand">
          <div className="logo">M</div>

          <div>
            <h1>MCQ Master</h1>
            <p>Banking & DRA Exam Preparation</p>
          </div>
        </div>

        <button className="reset-btn" onClick={resetProgress}>
          ↻ Reset Progress
        </button>
      </header>

      {/* CATEGORY SELECTION */}

      <div className="category-tabs">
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

      <div className="layout">

        {/* LEFT SIDEBAR */}

        <aside className="sidebar">
          <h3>
            {activeCategory === "Assignments"
              ? "YOUR ASSIGNMENTS"
              : "YOUR CHAPTERS"}
          </h3>

          <div className="file-list">

            {visibleFiles.map(file => (
              <button
                key={file.id}
                className={
                  activeFile?.id === file.id ? "active" : ""
                }
                onClick={() => loadFile(file)}
              >
                <span>📄 {file.title}</span>
                <span>›</span>
              </button>
            ))}

          </div>
        </aside>

        {/* MAIN CONTENT */}

        <main className="content">

          {!activeFile && (
            <div className="empty">
              <div style={{ fontSize: 45 }}>📚</div>
              <h2>Select an Assignment or Chapter</h2>
              <p>Choose a TXT file from the left sidebar.</p>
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
              {/* STATISTICS */}

              <div className="stats">
                <Stat title="Total Questions" value={questions.length} />
                <Stat title="Revealed" value={revealed.length} />
                <Stat
                  title="Remaining"
                  value={questions.length - revealed.length}
                />
                <Stat title="Progress" value={`${progress}%`} />
              </div>

              {/* TOOLBAR */}

              <div className="toolbar">
                <h2>{activeFile.title}</h2>

                <input
                  placeholder="🔍 Search questions..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              {/* PROGRESS BAR */}

              <div className="progress-track">
                <div style={{ width: `${progress}%` }} />
              </div>

              {/* QUESTION */}

              {!question ? (
                <div className="empty">
                  No questions found.
                </div>
              ) : (
                <>
                  <div className="question-meta">
                    <span>{activeFile.title}</span>
                    <span>
                      {index + 1} / {filtered.length}
                    </span>
                  </div>

                  <section
                    className="question-card"
                    onDoubleClick={revealAnswer}
                  >
                    <h2>
                      Q{question.number}. {question.text}
                    </h2>

                    <p className="hint">
                      Double-click a question or option to reveal the answer.
                    </p>

                    <div className="options">

                      {question.options.map(option => {
                        const done = revealed.includes(question.id);

                        const correct =
                          done && option.letter === question.answer;

                        const wrong =
                          done &&
                          selected[question.id] === option.letter &&
                          option.letter !== question.answer;

                        return (
                          <button
                            key={option.letter}
                            className={[
                              "option",
                              correct ? "correct" : "",
                              wrong ? "wrong" : ""
                            ].join(" ")}
                            onClick={() => {
                              if (!done) {
                                setSelected(old => ({
                                  ...old,
                                  [question.id]: option.letter
                                }));
                              }
                            }}
                            onDoubleClick={e => {
                              e.stopPropagation();
                              revealAnswer();
                            }}
                          >
                            <b>{option.letter}</b>
                            {option.text}
                          </button>
                        );
                      })}

                    </div>

                    {revealed.includes(question.id) && (
                      <div className="answer">
                        ✓ Correct Answer: {question.answer || "Not provided"}
                      </div>
                    )}

                  </section>

                  {/* NAVIGATION */}

                  <div className="navigation">
                    <button
                      disabled={index === 0}
                      onClick={() => setIndex(i => i - 1)}
                    >
                      ← Previous
                    </button>

                    <button
                      disabled={index === filtered.length - 1}
                      onClick={() => setIndex(i => i + 1)}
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
