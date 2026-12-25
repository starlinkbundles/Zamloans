import { ArrowLeft, Check, ChevronRight, Phone } from "lucide-react";
import { useState } from "react";

const HERO_IMAGE = "/manus-storage/public/async-images/SXxcSAzaTIC53I7ypYov4C/image-1.webp";

function Logo() {
  return (
    <div className="zam-logo" aria-label="ZamLoan">
      <span className="zam-part">zam</span><span className="loan-part">loan</span>
      <i aria-hidden="true" />
    </div>
  );
}

function Footer() {
  return (
    <footer className="footer-links">
      <a href="#user-care">User Care</a>
      <span aria-hidden="true" />
      <a href="#feedback">Feedback</a>
    </footer>
  );
}

export default function Home() {
  const [screen, setScreen] = useState<"landing" | "phone">("landing");
  const [phone, setPhone] = useState("");

  if (screen === "phone") {
    return (
      <main className="app-shell phone-screen">
        <section className="phone-card" aria-labelledby="phone-title">
          <button className="back-button" onClick={() => setScreen("landing")} aria-label="Go back">
            <ArrowLeft size={20} strokeWidth={1.8} />
          </button>
          <Logo />
          <div className="phone-copy">
            <div className="phone-icon"><Phone size={24} strokeWidth={1.8} /></div>
            <h1 id="phone-title">Enter your phone number</h1>
            <p>We’ll use your number to help you apply for your payroll loan.</p>
          </div>
          <form onSubmit={(event) => event.preventDefault()} className="phone-form">
            <label htmlFor="phone">Phone number</label>
            <div className="phone-input-wrap">
              <span>+260</span>
              <input
                id="phone"
                inputMode="tel"
                autoComplete="tel"
                placeholder="97 000 0000"
                value={phone}
                onChange={(event) => setPhone(event.target.value.replace(/[^0-9 ]/g, ""))}
              />
            </div>
            <button type="submit" className="primary-button phone-continue">
              Continue <ChevronRight size={19} />
            </button>
          </form>
          <Footer />
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell landing-screen">
      <section className="hero-section">
        <div className="hero-copy">
          <Logo />
          <p className="hero-kicker">Get a payroll loan for</p>
          <div className="loan-range" aria-label="Loan amounts from K5,000 to K100,000">
            <span>K5,000</span>
            <small>to</small>
            <span>K100,000</span>
          </div>
        </div>
        <div className="hero-person-wrap">
          <img src={HERO_IMAGE} alt="Smiling man holding a phone" className="hero-person" />
        </div>
        <div className="hero-swoosh" aria-hidden="true" />
      </section>

      <section className="benefits-section" aria-labelledby="benefits-title">
        <div className="section-heading">
          <span />
          <h2 id="benefits-title">Why Choose ZamLoan</h2>
          <span />
        </div>
        <ul className="benefit-list">
          {["No Paperwork", "Apply 100% via mobile", "Receive money within 1hr"].map((benefit) => (
            <li key={benefit}>
              <span className="check-box"><Check size={22} strokeWidth={3} /></span>
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
        <button className="primary-button next-button" onClick={() => setScreen("phone")}>
          Next
        </button>
        <Footer />
      </section>
    </main>
  );
}
