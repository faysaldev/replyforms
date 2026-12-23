"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "framer-motion"
import {
  AlignLeft,
  ArrowRight,
  AtSign,
  BarChart3,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronRight,
  CircleDot,
  Eye,
  GripVertical,
  ListPlus,
  MousePointer2,
  Pause,
  PencilLine,
  Play,
  RotateCcw,
  Settings2,
  Star,
  Type,
} from "lucide-react"
import Link from "next/link"
import { LogoMark } from "@/components/app/logo"
import { Scenery } from "./scene"

const fields = [
  { label: "Short answer", icon: Type, question: "Your name", hint: "Alex Morgan" },
  { label: "Email", icon: AtSign, question: "Email address", hint: "alex@example.com" },
  { label: "Multiple choice", icon: CircleDot, question: "Which activity sounds best?", hint: "" },
  { label: "Checkboxes", icon: CheckSquare, question: "What should we bring?", hint: "" },
  { label: "Long answer", icon: AlignLeft, question: "Anything else we should know?", hint: "Add a note" },
  { label: "Rating", icon: Star, question: "How excited are you?", hint: "" },
  { label: "Date", icon: CalendarDays, question: "When can you arrive?", hint: "" },
]
const choices = ["Sunrise hike", "Pottery workshop", "Kayak tour"]
const tabs = [
  { icon: PencilLine, label: "Build" },
  { icon: Eye, label: "Preview" },
  { icon: BarChart3, label: "Replies" },
]
const steps = [
  ["Build your form", "Choose fields, reorder questions and show people only what applies to them with conditional logic."],
  ["Share it anywhere", "Publish a link or embed a form on your website. People can reply from any device without an account."],
  ["See the results", "Track completion, review individual replies and export a CSV or send new rows to Google Sheets."],
]
function Question({
  field,
  question,
  answer,
  onAnswer,
}: {
  field: number
  question: string
  answer: string
  onAnswer: (v: string) => void
}) {
  const props = {
    value: answer,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onAnswer(e.target.value),
    "aria-label": question,
    placeholder: fields[field].hint,
  }
  if (field === 2 || field === 3)
    return (
      <div className="rf-options">
        {(field === 2 ? choices : ["Water", "Snacks", "Sunscreen"]).map((option) => {
          const values = answer.split(",").filter(Boolean)
          return (
            <label key={option}>
              <input
                type={field === 2 ? "radio" : "checkbox"}
                name="demo-choice"
                checked={values.includes(option)}
                onChange={(e) =>
                  onAnswer(field === 2 ? option : (e.target.checked ? [...values, option] : values.filter((v) => v !== option)).join(","))
                }
              />
              {option}
            </label>
          )
        })}
      </div>
    )
  if (field === 5)
    return (
      <div className="rf-stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={n + " stars"} aria-pressed={answer === String(n)} onClick={() => onAnswer(String(n))}>
            <Star fill={n <= Number(answer) ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
    )
  if (field === 4) return <textarea {...props} />
  return <input {...props} autoComplete="off" type={field === 1 ? "email" : field === 6 ? "date" : "text"} />
}

export function Hero() {
  const [tab, setTab] = useState(0)
  const [field, setField] = useState(2)
  const [answer, setAnswer] = useState("")
  const [sent, setSent] = useState("")
  const [playing, setPlaying] = useState(false)
  const [required, setRequired] = useState(true)
  const [error, setError] = useState(false)
  const [custom, setCustom] = useState<string | null>(null)
  const [paused, setPaused] = useState(false)
  const [interacted, setInteracted] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const question = custom?.trim() || fields[field].question
  const stop = () => {
    setPlaying(false)
    setPaused(false)
    setInteracted(true)
  }
  const go = (next: number) => {
    stop()
    setError(false)
    setTab(next)
  }
  const select = (n: number) => {
    setField(n)
    setCustom(null)
    setAnswer("")
    setSent("")
    go(0)
  }
  const focusDemo = () => {
    stage.current?.scrollIntoView({ block: "center", behavior: reduce ? "instant" : "smooth" })
    stage.current?.focus({ preventScroll: true })
  }
  function play() {
    if (playing) {
      setPaused(true)
      setPlaying(false)
      return
    }
    if (!paused) {
      select(2)
      setRequired(true)
    }
    setPaused(false)
    setPlaying(true)
    focusDemo()
  }
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(
      () => {
        if (tab === 0) setTab(1)
        else if (!answer) setAnswer(choices[0])
        else {
          setSent(choices[0])
          setTab(2)
          setPlaying(false)
        }
      },
      tab === 0 ? 2400 : answer ? 1700 : 1350,
    )
    return () => clearTimeout(timer)
  }, [playing, tab, answer])
  return (
    <MotionConfig reducedMotion="user">
      <section className="rf-hero" aria-labelledby="hero-title">
        <div className="rf-intro">
          <h1 id="hero-title">
            Create forms. Collect replies. <span>Take action.</span>
          </h1>
          <p>
            Build beautiful online forms and surveys, share them anywhere,
            <br className="rf-wide" /> and turn responses into insights. No coding needed.
          </p>
          <div className="rf-ctas">
            <Link className="rf-button rf-primary" href="/register">
              Start building for free <ArrowRight size={19} />
            </Link>
            <button className="rf-button rf-outline" onClick={play}>
              {playing ? <Pause size={16} /> : <Play size={15} fill="currentColor" />}
              {playing ? "Pause demo" : paused ? "Resume demo" : "Watch demo"}
            </button>
          </div>
        </div>
        <div className="rf-perspective">
          <Scenery />
          <div
            className="rf-stage"
            data-interacted={interacted}
            id="demo"
            ref={stage}
            tabIndex={-1}
            role="region"
            aria-label="Interactive sample form. Replies stay in this tab."
          >
            <div className="rf-moving-field" aria-hidden>
              <CircleDot size={18} />
              Multiple choice
              <MousePointer2 size={26} fill="currentColor" stroke="white" />
            </div>
            <div className="rf-window">
              <div className="rf-toolbar">
                <div className="rf-crumb">
                  <LogoMark className="size-7" />
                  <ChevronRight size={15} />
                  Team retreat
                </div>
                <div className="rf-tabs">
                  {tabs.map(({ icon: Icon, label }, n) => (
                    <button key={label} aria-pressed={tab === n} onClick={() => go(n)}>
                      <Icon size={16} />
                      {label}
                    </button>
                  ))}
                </div>
                <button type="button" className="rf-demo-control" onClick={play}>
                  {playing ? <Pause size={13} /> : <Play size={13} fill="currentColor" />}
                  {playing ? "Pause" : paused ? "Resume" : "Play demo"}
                </button>
              </div>
              <span className="sr-only" role="status">
                {`${tabs[tab].label} demo.${playing && answer ? " Sunrise hike selected." : ""}`}
              </span>
              <div className="rf-body">
                {tab === 0 && (
                  <aside className="rf-field-list">
                    <h3>
                      <ListPlus size={18} />
                      Form fields
                    </h3>
                    <div>
                      {fields.map(({ label, icon: Icon }, n) => (
                        <button key={label} aria-pressed={field === n} onClick={() => select(n)}>
                          <Icon size={17} />
                          {label}
                          <GripVertical size={14} />
                        </button>
                      ))}
                    </div>
                  </aside>
                )}
                <div className="rf-canvas">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={tab}
                      initial={{ opacity: 0, y: 9 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: reduce ? 0 : 0.24 }}
                      className="rf-paper"
                    >
                      {tab === 2 ? (
                        <div className="rf-report" aria-live="polite">
                          <small>Team retreat · Sample results</small>
                          <h3>{sent ? "1 new reply" : "Replies"}</h3>
                          {sent && (
                            <p className="rf-answer">
                              <Check size={17} />
                              {sent}
                            </p>
                          )}
                          <strong>{question}</strong>
                          {field === 2 ? (
                            choices.map((choice, i) => {
                              const votes = [14, 8, 4][i] + Number(sent === choice)
                              return (
                                <div className="rf-result" key={choice}>
                                  {choice}
                                  <b>{votes}</b>
                                  <motion.span
                                    initial={{ width: 0 }}
                                    animate={{ width: votes * 5 + "%" }}
                                    transition={{ duration: reduce ? 0 : 0.65 }}
                                  />
                                </div>
                              )
                            })
                          ) : (
                            <p>{sent ? "Your sample reply is shown above." : "Send a test reply from Preview to see it here."}</p>
                          )}
                          <button
                            className="rf-sample-button"
                            onClick={() => {
                              select(2)
                              setRequired(true)
                            }}
                          >
                            <RotateCcw size={15} /> Reset demo
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="rf-cover" aria-hidden>
                            <div />
                          </div>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault()
                              stop()
                              if (tab === 0) {
                                go(1)
                                return
                              }
                              if (required && !answer.trim()) {
                                setError(true)
                                return
                              }
                              setSent(answer.trim() || "Skipped")
                              go(2)
                            }}
                          >
                            <h3>Team retreat RSVP</h3>
                            <p>Help us plan a weekend in the mountains.</p>
                            <motion.fieldset
                              key={field}
                              className={tab === 0 ? "rf-selected" : ""}
                              initial={reduce ? false : { opacity: 0.75, scale: 0.985 }}
                              animate={{ opacity: 1, scale: 1 }}
                            >
                              <legend>
                                {question}
                                {required && <span> *</span>}
                              </legend>
                              <Question
                                field={field}
                                question={question}
                                answer={answer}
                                onAnswer={(v) => {
                                  stop()
                                  setAnswer(v)
                                  setError(false)
                                }}
                              />
                              {error && <p role="alert">Answer this question before sending.</p>}
                              {tab === 0 && (
                                <motion.div
                                  aria-hidden
                                  className="rf-pointer"
                                  initial={reduce ? false : { x: -95, y: -55 }}
                                  animate={{ x: 0, y: 0 }}
                                  transition={{ delay: 0.45, duration: 0.85, ease: "easeInOut" }}
                                >
                                  <MousePointer2 size={30} fill="currentColor" stroke="white" strokeWidth={1.4} />
                                  <span>You</span>
                                </motion.div>
                              )}
                            </motion.fieldset>
                            <button className="rf-sample-button">
                              {tab === 0 ? "Preview form" : "Send test reply"} <ArrowRight size={15} />
                            </button>
                          </form>
                        </>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
                {tab === 0 && (
                  <aside className="rf-settings">
                    <h3>
                      <Settings2 size={17} />
                      Field settings
                    </h3>
                    <label>
                      Question
                      <input
                        value={custom ?? fields[field].question}
                        onFocus={(e) => {
                          stop()
                          e.target.select()
                        }}
                        onChange={(e) => {
                          setCustom(e.target.value)
                          setSent("")
                        }}
                        maxLength={60}
                      />
                    </label>
                    <label>
                      Required
                      <input
                        role="switch"
                        type="checkbox"
                        checked={required}
                        onChange={() => {
                          stop()
                          setRequired(!required)
                        }}
                      />
                    </label>
                    {field === 2 && (
                      <div>
                        Choices
                        {choices.map((v) => (
                          <p key={v}>
                            <GripVertical size={14} />
                            {v}
                          </p>
                        ))}
                      </div>
                    )}
                  </aside>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
      <section id="how-it-works" className="rf-wrap rf-process rf-section">
        <h2>How it works</h2>
        <div className="rf-steps">
          <svg aria-hidden="true" viewBox="0 0 900 60" preserveAspectRatio="none">
            <path
              className="rf-path"
              pathLength="1"
              d="M20 30 Q220 -18 450 30 T880 30"
              strokeDasharray="1"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
            />
          </svg>
          {steps.map(([title, caption], i) => (
            <div key={title}>
              <b>{i + 1}</b>
              <h3>{title}</h3>
              <p>{caption}</p>
              <button
                onClick={() => {
                  go(i)
                  focusDemo()
                }}
              >
                {["Try the builder", "Preview the form", "Explore replies"][i]} <ArrowRight size={16} />
              </button>
            </div>
          ))}
        </div>
      </section>
    </MotionConfig>
  )
}
