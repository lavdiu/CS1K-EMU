// @ts-check
import { useMemo } from 'preact/hooks';
import { runSample } from '../teach/guide/sample.js';

/**
 * One example session, replayed through the engine. Typed input is bold; notes sit under the line.
 * @param {{ sample: import('../teach/guide/sample.js').Sample }} props
 */
export function SampleScreen({ sample }) {
  const { lines } = useMemo(() => runSample(sample), [sample]);
  return (
    <div className="lesson-code sample">
      {sample.title && <div className="sample-title">{sample.title}</div>}
      {lines.map((line, i) => (
        <div key={i}>
          {line.skipped ? (
            <span className="sample-note">… {line.skipped} more lines</span>
          ) : (
            (line.text || line.input !== undefined || !line.note) && (
              <div className="sample-line">
                {line.text}
                {line.input === '' ? <span className="sample-enter">⏎</span> : <b>{line.input}</b>}
              </div>
            )
          )}
          {line.note && <div className="sample-note">↳ {line.note}</div>}
        </div>
      ))}
    </div>
  );
}
