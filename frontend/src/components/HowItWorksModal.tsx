import { useState } from "react";
import { Code2, FileSpreadsheet, Swords, Trophy, Zap } from "lucide-react";

interface HowItWorksModalProps {
  onClose: () => void;
}

const GUIDE_STEPS = [
  {
    num: 1,
    title: "Upload & Map Your Practice Sheet",
    icon: FileSpreadsheet,
    where: "Top Bar -> Import Sheet -> Upload .xlsx / .csv",
    detail:
      "Upload any Striver, NeetCode, or college sheet. Map Question, Topic, and Link columns once — your exact sheet order and solved status stay synced.",
    preview: (
      <div className="guide-mock">
        <div className="guide-mock-bar">
          <span className="badge badge-amber">1. Import Sheet</span>
          <span className="badge">Map: Question · Topic · Link</span>
        </div>
        <div className="guide-mock-row">
          <span>Minimum Size Subarray Sum</span>
          <span className="guide-callout">Click Code →</span>
        </div>
        <div className="guide-mock-row">
          <span>Two Sum</span>
          <span className="badge badge-green">Solved ✓</span>
        </div>
      </div>
    ),
  },
  {
    num: 2,
    title: "4-Language IDE, Visual Dry Run & Doubts",
    icon: Code2,
    where: "Problems -> Click Code -> Run / Submit / Ask Doubt",
    detail:
      "Switch between Python 3, C++, Java, and JavaScript. On Wrong Answer, open Visual Dry Run and press Auto-Play. Select any line and click Ask Doubt.",
    preview: (
      <div className="guide-mock">
        <div className="guide-mock-bar">
          <span className="badge badge-green">▶ Run</span>
          <span className="guide-callout">Submit (Judge0 Live)</span>
          <span className="badge badge-amber">Ask Doubt</span>
        </div>
        <div className="guide-mock-cells">
          <span className="guide-cell">2</span>
          <span className="guide-cell guide-cell-on">3 [L]</span>
          <span className="guide-cell guide-cell-on">1 [R]</span>
          <span className="guide-cell">4</span>
        </div>
      </div>
    ),
  },
  {
    num: 3,
    title: "Beat the Interview Twist & Break My Code",
    icon: Zap,
    where: "Inside IDE -> Left Panel -> ⚡ Interview Twist",
    detail:
      "Prove you didn't memorize the solution: identify the pattern in an untagged story (Twist 1), then run a counterexample when constraints change (Twist 2).",
    preview: (
      <div className="guide-mock">
        <div className="guide-mock-bar">
          <span className="badge badge-amber">⚡ Interview Twist</span>
          <span className="guide-callout">Break My Code</span>
        </div>
        <div className="guide-mock-row">
          <span>Input: target=4, nums=[-2, 5]</span>
          <span className="badge badge-green">Broken: 0 vs 1 ✓</span>
        </div>
      </div>
    ),
  },
  {
    num: 4,
    title: "Weekly Test, 1v1 Arena & Leaderboard",
    icon: Trophy,
    where: "Top Bar -> Weekly Test / 1v1 Arena / Leaderboard",
    detail:
      "Take randomized Weekly Revision Tests built from problems you solved, or race a live coder / AlgoBot (Computer) in 1v1 Arena to earn Coins, Badges & Rank!",
    preview: (
      <div className="guide-mock">
        <div className="guide-mock-bar">
          <span className="badge badge-amber">Weekly Test (+120 Coins)</span>
          <span className="guide-callout">1v1 Arena vs AlgoBot</span>
        </div>
        <div className="guide-mock-row">
          <span><Swords size={12} style={{ verticalAlign: "middle" }} /> You 4 — 2 AlgoBot</span>
          <span className="badge badge-green">Victory +50 Coins</span>
        </div>
      </div>
    ),
  },
];

export function HowItWorksModal({ onClose }: HowItWorksModalProps) {
  const [selectedStep, setSelectedStep] = useState<number>(0);
  const current = GUIDE_STEPS[selectedStep];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="How NextCode Works">
      <div className="modal-card" style={{ maxWidth: 780 }} onClick={(e) => e.stopPropagation()}>
        <div className="toolbar" style={{ marginBottom: 12 }}>
          <div className="btn-row">
            <img src="/nextcode-logo.svg" alt="NextCode" className="brand-logo-img" />
            <div>
              <h2 className="card-title" style={{ margin: 0 }}>How to Use NextCode (Visual Guide)</h2>
              <p className="card-subtitle" style={{ margin: 0 }}>
                Step-by-step walkthrough — click any step to see where to go and what to click.
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-soft btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="guide-grid" style={{ marginBottom: 14 }}>
          {GUIDE_STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <button
                key={step.num}
                type="button"
                className={selectedStep === idx ? "guide-step guide-step-active" : "guide-step"}
                style={{ textAlign: "left", cursor: "pointer" }}
                onClick={() => setSelectedStep(idx)}
              >
                <div className="btn-row" style={{ marginBottom: 6 }}>
                  <span className="guide-step-num">{step.num}</span>
                  <Icon size={15} style={{ color: "var(--lc-amber)" }} />
                </div>
                <h4>{step.title}</h4>
                <p>{step.where}</p>
              </button>
            );
          })}
        </div>

        <div className="twist-box">
          <div className="toolbar" style={{ marginBottom: 8 }}>
            <strong>Step {current.num}: {current.title}</strong>
            <span className="badge badge-blue">{current.where}</span>
          </div>
          <p className="card-subtitle" style={{ margin: "0 0 10px" }}>{current.detail}</p>
          {current.preview}
        </div>
      </div>
    </div>
  );
}
