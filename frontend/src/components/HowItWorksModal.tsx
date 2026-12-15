interface HowItWorksModalProps {
  onClose: () => void;
}

export function HowItWorksModal({ onClose }: HowItWorksModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="How NextCode Works">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="toolbar" style={{ marginBottom: 8 }}>
          <div>
            <h2 className="card-title">How NextCode Works</h2>
            <p className="card-subtitle">4 simple steps to practice any DSA sheet without memorizing.</p>
          </div>
          <button type="button" className="btn btn-soft btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="guide-grid">
          <div className="guide-step">
            <span className="guide-step-num">1</span>
            <h4>Load Your Sheet</h4>
            <p>Upload any .xlsx or .csv practice sheet, or click Load Demo Sheet to start instantly.</p>
          </div>

          <div className="guide-step">
            <span className="guide-step-num">2</span>
            <h4>Code Inside NextCode</h4>
            <p>Click <strong>Code</strong> on matched problems to solve in C++, Java, Python, or JavaScript with auto-saved drafts.</p>
          </div>

          <div className="guide-step">
            <span className="guide-step-num">3</span>
            <h4>Debug With Dry Run &amp; Doubt</h4>
            <p>Highlight any code line and click <strong>Ask Doubt</strong>. Switch feedback between English and Simple Hinglish anytime.</p>
          </div>

          <div className="guide-step">
            <span className="guide-step-num">4</span>
            <h4>Beat the Interview Twist</h4>
            <p>Click <strong>Twist</strong> to test if you can spot the pattern in a new story and catch edge cases when constraints change.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
