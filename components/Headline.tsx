import { Fragment } from 'react';

/** A headline whose letters can fall one by one (lib/fall.ts). Screen readers and page search get the plain sentence. */
export default function Headline({ children }: { children: string }) {
  return (
    <>
      <span className="sr">{children}</span>
      <span aria-hidden="true">
        {children.split(' ').map((word, i) => (
          <Fragment key={i}>{i > 0 && ' '}<span className="word">{[...word].map((c, j) => <span key={j} className="letter">{c}</span>)}</span></Fragment>
        ))}
      </span>
    </>
  );
}
