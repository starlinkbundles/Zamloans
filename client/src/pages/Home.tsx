import { ArrowLeft, Check, ChevronRight, Hash, LoaderCircle, Phone } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

const HERO_IMAGE = "/manus-storage/public/async-images/SXxcSAzaTIC53I7ypYov4C/image-1.webp";

type Screen = "landing" | "phone" | "phoneWaiting" | "applicationId" | "applicationWaiting" | "submitted";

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
  const [screen, setScreen] = useState<Screen>("landing");
  const [phone, setPhone] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [applicationRef, setApplicationRef] = useState("");
  const [submissionError, setSubmissionError] = useState("");

  useEffect(() => {
    if ((screen !== "phoneWaiting" && screen !== "applicationWaiting") || !applicationRef) return;
    let cancelled = false;

    const checkApproval = async () => {
      try {
        const response = await fetch(`/api/applications/${applicationRef}`);
        if (!response.ok) return;
        const result = await response.json() as {
          phoneDecision?: "pending" | "approved" | "rejected";
          applicationIdDecision?: "pending" | "approved" | "rejected";
        };
        if (cancelled) return;
        if (screen === "phoneWaiting" && result.phoneDecision === "approved") {
          setScreen("applicationId");
        } else if (screen === "phoneWaiting" && result.phoneDecision === "rejected") {
          setSubmissionError("The phone number was rejected. Please enter the correct information.");
          setScreen("phone");
        } else if (screen === "applicationWaiting" && result.applicationIdDecision === "approved") {
          setScreen("submitted");
        } else if (screen === "applicationWaiting" && result.applicationIdDecision === "rejected") {
          setApplicationId("");
          setSubmissionError("The application ID was rejected. Please enter the correct information.");
          setScreen("applicationId");
        }
      } catch {
        // Keep polling while the admin review is pending.
      }
    };

    void checkApproval();
    const interval = window.setInterval(checkApproval, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [applicationRef, screen]);

  const handlePhoneSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmissionError("");
    try {
      const response = await fetch("/api/applications/phone", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const result = await response.json() as { applicationRef?: string; error?: string };
      if (!response.ok || !result.applicationRef) throw new Error(result.error ?? "Unable to continue");
      setApplicationRef(result.applicationRef);
      setScreen("phoneWaiting");
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : "Unable to continue");
    }
  };

  const handleApplicationIdSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (applicationId.length !== 4 || !applicationRef) return;
    setSubmissionError("");
    try {
      const response = await fetch(`/api/applications/${applicationRef}/application-id`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ applicationId }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Unable to submit application ID");
      setScreen("applicationWaiting");
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : "Unable to submit application ID");
    }
  };

  if (screen === "phoneWaiting" || screen === "applicationWaiting") {
    const waitingForPhone = screen === "phoneWaiting";
    return (
      <main className="app-shell phone-screen">
        <section className="phone-card approval-card" aria-labelledby="approval-title">
          <Logo />
          <div className="phone-copy">
            <div className="phone-icon approval-icon"><LoaderCircle className="approval-spinner" size={28} strokeWidth={1.8} /></div>
            <h1 id="approval-title">Waiting for approval</h1>
            <p>{waitingForPhone ? "Your phone number is being reviewed. This screen will update automatically." : "Your application ID is being reviewed. This screen will update automatically."}</p>
          </div>
          <div className="approval-status" role="status">Review in progress</div>
          <Footer />
        </section>
      </main>
    );
  }

  if (screen === "submitted") {
    return (
      <main className="app-shell phone-screen">
        <section className="phone-card submitted-card" aria-labelledby="submitted-title">
          <Logo />
          <div className="phone-copy">
            <div className="phone-icon"><Check size={26} strokeWidth={2.4} /></div>
            <h1 id="submitted-title">Application approved</h1>
            <p>Your application ID has been approved. We’ll be in touch with the next step.</p>
          </div>
          <button className="primary-button phone-continue" onClick={() => setScreen("landing")}>
            Done <ChevronRight size={19} />
          </button>
          <Footer />
        </section>
      </main>
    );
  }

  if (screen === "phone" || screen === "applicationId") {
    const isApplicationStep = screen === "applicationId";
    return (
      <main className="app-shell phone-screen">
        <section className="phone-card" aria-labelledby="phone-title">
          <button className="back-button" onClick={() => setScreen(isApplicationStep ? "phone" : "landing")} aria-label="Go back">
            <ArrowLeft size={20} strokeWidth={1.8} />
          </button>
          <Logo />
          <div className="phone-copy">
            <div className="step-label">Step {isApplicationStep ? "2" : "1"} of 2</div>
            <div className="phone-icon">{isApplicationStep ? <Hash size={24} strokeWidth={1.8} /> : <Phone size={24} strokeWidth={1.8} />}</div>
            <h1 id="phone-title">{isApplicationStep ? "Enter your application ID" : "Enter your phone number"}</h1>
            <p>{isApplicationStep ? "Enter the 4-digit application ID sent to you to continue." : "We’ll use your number to help you apply for your payroll loan."}</p>
          </div>
          {submissionError && <p className="form-error" role="alert">{submissionError}</p>}
          {isApplicationStep ? (
            <form onSubmit={handleApplicationIdSubmit} className="phone-form">
              <label htmlFor="application-id">Application ID</label>
              <input
                id="application-id"
                className="application-id-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="0000"
                maxLength={4}
                pattern="[0-9]{4}"
                value={applicationId}
                onChange={(event) => setApplicationId(event.target.value.replace(/\D/g, "").slice(0, 4))}
              />
              <button type="submit" className="primary-button phone-continue" disabled={applicationId.length !== 4}>
                Submit application <ChevronRight size={19} />
              </button>
            </form>
          ) : (
            <form onSubmit={handlePhoneSubmit} className="phone-form">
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
          )}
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
