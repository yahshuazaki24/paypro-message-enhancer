import logo from "@/assets/yahshua-logo.png.asset.json";
import footerLine from "@/assets/yahshua-footer-line.png.asset.json";
import {
  guideInline,
  securityNote,
  supportDetailRows,
  type Guide,
  type GuideSection,
} from "@/lib/guide-rules";

function Inline({ text }: { text: string }) {
  return (
    <>
      {guideInline(text).map((part, i) =>
        part.kind === "bold" ? (
          <strong key={i}><Inline text={part.text} /></strong>
        ) : part.kind === "confirm" ? (
          <mark key={i} className="g-confirm">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}

function Bullets({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="g-block">
      <div className="g-label">{label}</div>
      <ul className="g-bullets">
        {items.map((item, i) => (
          <li key={i}>
            <Inline text={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}

const audienceMeaning: Record<string, string> = {
  "For HR admins": "Steps done by your company's HR or payroll admin.",
  "For employees": "Steps done by the employee on their phone or computer.",
};

function Section({ section, manual }: { section: GuideSection; manual: boolean }) {
  const table = section.table && section.table.headers.length ? section.table : null;
  return (
    <section className="g-section">
      <h2 className="g-h2">
        <Inline text={section.title} />
      </h2>
      {section.tagline && (
        <p className="g-tagline">
          <Inline text={section.tagline} />
        </p>
      )}
      {(section.description || section.audience) && (
        <div className="g-callout g-note">
          {section.description && (
            <>
              <strong>Description:</strong> <Inline text={section.description} />{" "}
            </>
          )}
          {section.audience && <span className="g-tag">{section.audience}</span>}
        </div>
      )}
      <Bullets label="POSSIBLE CAUSES" items={section.causes} />
      {section.steps.length > 0 && (
        <div className="g-block">
          <div className="g-label">{manual ? "STEPS" : "STEP-BY-STEP TROUBLESHOOTING"}</div>
          <ol className="g-steps">
            {section.steps.map((step, i) => (
              <li key={i}>
                <strong>{i + 1}.</strong> <Inline text={step.replace(/^\s*\d+[.)]\s*/, "")} />
              </li>
            ))}
          </ol>
        </div>
      )}
      {table && (
        <table className="g-table">
          <thead>
            <tr>
              {table.headers.map((h, i) => (
                <th key={i}>
                  <Inline text={h} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>
                    <Inline text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {section.expected && (
        <div className="g-callout g-expected">
          <div className="g-callout-title">Expected result</div>
          <Inline text={section.expected} />
        </div>
      )}
      {section.important && (
        <div className="g-callout g-important">
          <div className="g-callout-title">Important</div>
          <Inline text={section.important} />
        </div>
      )}
      <Bullets label="IF THE ISSUE PERSISTS" items={section.persists} />
      <Bullets label="HELPFUL REMINDERS" items={section.reminders} />
    </section>
  );
}

/** The one renderer for the guide: used by the Preview modal and the print output. */
export function GuideDocument({ guide }: { guide: Guide }) {
  const manual = guide.eyebrow.endsWith("USER MANUAL");
  const multiPart = guide.parts.length > 1;
  return (
    <table className="guide-sheet">
      <thead>
        <tr>
          <td className="g-head-cell">
            <div className="g-header">
              <img src={logo.url} alt="YAHSHUA logo" className="g-logo" />
              <div>
                <div className="g-company">YAHSHUA Outsourcing Worldwide Inc.</div>
                <div className="g-address">
                  Unit #12 2F E-Max Building, Block 71 Lot 5 Phase 4 Xavier Estates
                </div>
                <div className="g-address">
                  Masterson Avenue, Upper Balulang, Cagayan de Oro City, Philippines 9000
                </div>
              </div>
            </div>
          </td>
        </tr>
      </thead>
      <tfoot>
        <tr>
          <td className="g-foot-cell">
            <img src={footerLine.url} alt="" className="g-footer-line" />
          </td>
        </tr>
      </tfoot>
      <tbody>
        <tr>
          <td className="g-body-cell">
            <div className="g-body">
              <div className="g-eyebrow">{guide.eyebrow}</div>
              <h1 className="g-title">
                <Inline text={guide.title} />
              </h1>
              {guide.subtitle && (
                <p className="g-subtitle">
                  <Inline text={guide.subtitle} />
                </p>
              )}
              {guide.audiences.length > 0 && (
                <div className="g-block">
                  <div className="g-label">WHO THIS GUIDE IS FOR</div>
                  <table className="g-table">
                    <thead>
                      <tr>
                        <th>Label</th>
                        <th>Meaning</th>
                      </tr>
                    </thead>
                    <tbody>
                      {guide.audiences.map((a) => (
                        <tr key={a}>
                          <td>
                            <span className="g-tag">{a}</span>
                          </td>
                          <td>{audienceMeaning[a] ?? ""}</td>
                        </tr>
                      ))}
                      <tr>
                        <td>
                          <strong>Contact YAHSHUA Support</strong>
                        </td>
                        <td>
                          The problem needs YAHSHUA Support. See "Contacting YAHSHUA Support" at the
                          end.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
              {multiPart && (
                <div className="g-block">
                  <div className="g-label">WHAT'S INSIDE</div>
                  <table className="g-table">
                    <thead>
                      <tr>
                        <th>Part</th>
                        <th>Topic</th>
                      </tr>
                    </thead>
                    <tbody>
                      {guide.quickHelp.length > 0 && (
                        <tr>
                          <td>Quick help</td>
                          <td>Find your problem and the first thing to try</td>
                        </tr>
                      )}
                      {guide.parts.map((p, i) => (
                        <tr key={i}>
                          <td>{p.label.replace(/^PART/i, "Part")}</td>
                          <td>
                            <Inline text={p.title} />
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td>Last page</td>
                        <td>Contacting YAHSHUA Support</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
              {guide.quickHelp.length > 0 && (
                <div className="g-part">
                  <div className="g-eyebrow">START HERE</div>
                  <h1 className="g-h1">Quick help</h1>
                  <div className="g-label">WHAT ARE YOU SEEING?</div>
                  <table className="g-table">
                    <thead>
                      <tr>
                        <th>You see</th>
                        <th>Try this first</th>
                        <th>Go to</th>
                      </tr>
                    </thead>
                    <tbody>
                      {guide.quickHelp.map((q, i) => (
                        <tr key={i}>
                          <td>
                            <Inline text={q.see} />
                          </td>
                          <td>
                            <Inline text={q.tryFirst} />
                          </td>
                          <td>
                            <Inline text={q.goTo} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {guide.parts.map((part, i) => (
                <div className={multiPart || guide.quickHelp.length ? "g-part" : ""} key={i}>
                  {part.label && <div className="g-eyebrow">{part.label}</div>}
                  {(multiPart || part.title !== guide.title) && part.title && (
                    <h1 className="g-h1">
                      <Inline text={part.title} />
                    </h1>
                  )}
                  {part.sections.map((s, j) => (
                    <Section key={j} section={s} manual={manual} />
                  ))}
                </div>
              ))}
              <div className="g-part">
                <div className="g-eyebrow">NEED MORE HELP?</div>
                <h1 className="g-h1">Contacting YAHSHUA Support</h1>
                <Bullets label="CONTACT YAHSHUA SUPPORT WHEN" items={guide.contactWhen} />
                <div className="g-block">
                  <div className="g-label">PLEASE INCLUDE THESE DETAILS</div>
                  <table className="g-table">
                    <thead>
                      <tr>
                        <th>Detail</th>
                        <th>Your answer</th>
                      </tr>
                    </thead>
                    <tbody>
                      {supportDetailRows.map((row) => (
                        <tr key={row}>
                          <td>{row}</td>
                          <td className="g-answer" />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="g-callout g-warning">{securityNote}</div>
              </div>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  );
}
