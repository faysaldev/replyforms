"use client"

import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ArrowRight, BriefcaseBusiness, CalendarDays, Check, GraduationCap, MessagesSquare } from "lucide-react"

const examples = [
  {
    icon: MessagesSquare,
    label: "Customer feedback",
    detail: "Find out what customers value and where they get stuck.",
    title: "Product feedback",
    question: "What should we improve next?",
    answers: ["Getting started", "Team collaboration", "Reports and analytics"],
  },
  {
    icon: BriefcaseBusiness,
    label: "Client inquiries",
    detail: "Collect a project brief before the first call and route it to your team with a webhook.",
    title: "Project inquiry",
    question: "What can we help you with?",
    answers: ["Brand identity", "Website design", "Product development"],
  },
  {
    icon: CalendarDays,
    label: "Event registration",
    detail: "Gather RSVPs, plan sessions and send a confirmation email to each guest.",
    title: "Creative meetup",
    question: "Which session will you join?",
    answers: ["Design workshop", "Portfolio reviews", "Networking lunch"],
  },
  {
    icon: GraduationCap,
    label: "Education",
    detail: "Check understanding after a lesson and see which topics need another look.",
    title: "Course check-in",
    question: "How did today’s lesson go?",
    answers: ["Ready to move on", "I’d like more practice", "I need some help"],
  },
]
export function UseCases() {
  const [active, setActive] = useState(0)
  const [answer, setAnswer] = useState("")
  const [done, setDone] = useState(false)
  const reduce = useReducedMotion()
  const { icon: Icon, title, question, answers } = examples[active]
  function reset() {
    setDone(false)
    setAnswer("")
  }
  return (
    <section id="use-cases" className="rf-section rf-examples">
      <div className="rf-wrap">
        <div>
          <h2>What will you build?</h2>
          <div className="rf-selectors">
            {examples.map(({ icon: Item, label, detail }, i) => (
              <button
                key={label}
                aria-pressed={i === active}
                onClick={() => {
                  setActive(i)
                  reset()
                }}
              >
                <Item size={22} />
                <span>
                  {label}{" "}
                  {active === i && <small>{detail}</small>}
                </span>
                <ArrowRight size={20} />
              </button>
            ))}
          </div>
        </div>
        <div className="rf-example" data-example={active}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.form
              key={active}
              initial={{ opacity: 0, y: reduce ? 0 : 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.2 }}
              onSubmit={(e) => {
                e.preventDefault()
                setDone(true)
              }}
            >
              <Icon size={32} />
              <h3>{title}</h3>
              {done ? (
                <div role="status">
                  <Check /> Demo complete. You chose “{answer}”.
                  <button type="button" onClick={reset} className="rf-sample-button">
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <fieldset>
                    <legend>{question}</legend>
                    {answers.map((v) => (
                      <label key={v}>
                        <input type="radio" required name="example" value={v} checked={v === answer} onChange={() => setAnswer(v)} />
                        {v}
                      </label>
                    ))}
                  </fieldset>
                  <button className="rf-sample-button">
                    Try this form <ArrowRight size={15} />
                  </button>
                </>
              )}
              <p>Sample only. Your answer stays on this page.</p>
            </motion.form>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
