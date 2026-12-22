"use client"

import { ArrowRight, Menu, X } from "lucide-react"
import Link from "next/link"
import { useRef, useState } from "react"
import { Logo } from "@/components/app/logo"
import { links } from "./links"
import { ThemeToggle } from "@/components/app/theme-toggle"

export function Navigation() {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <header
      className="rf-nav"
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          setOpen(false)
          trigger.current?.focus()
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <div className="rf-wrap">
        <a className="inline-flex" href="#top" onClick={() => setOpen(false)}>
          <Logo />
        </a>
        <nav aria-label="Main" className="rf-nav-links">
          {links.map(([text, href]) => (
            <a key={href} href={href}>
              {text}
            </a>
          ))}
        </nav>
        <div className="rf-actions">
          <ThemeToggle />
          <Link className="rf-login" href="/login">
            Log in
          </Link>
          <Link href="/register" className="rf-button rf-black">
            Get started <ArrowRight size={16} />
          </Link>
          <button
            ref={trigger}
            className="rf-menu"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close navigation" : "Open navigation"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <nav id="mobile-nav" className="rf-drawer" hidden={!open} aria-label="Mobile" onClick={() => setOpen(false)}>
        {links.map(([text, href]) => (
          <a key={href} href={href}>
            {text}
          </a>
        ))}
        <Link href="/login">Log in</Link>
      </nav>
    </header>
  )
}
