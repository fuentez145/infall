import Choose from '@/components/Choose';
import Clocks from '@/components/Clocks';
import Headline from '@/components/Headline';
import Hole from '@/components/Hole';
import Menu from '@/components/Menu';
import Progress from '@/components/Progress';
import Yours from '@/components/Yours';
import { links } from '@/lib/links';
import { sources, stops } from '@/lib/story';

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="brand" href="#main">Infall</a>
        <nav className="inline" aria-label="Main">
          {links.map((l) => <a key={l.href} href={l.href} data-spy={l.spy}>{l.name}</a>)}
        </nav>
        <Menu />
        <Progress />
      </header>

      <Hole />

      <main id="main">
        <section className="stop hero" data-stop="hero">
          <div className="pin">
            <div className="copy">
              <h1><Headline>Fall into a black hole</Headline></h1>
              <p>Light bends here the way it would around a real one.</p>
              <p className="sr">Picture: a black circle in space with a tilted, glowing disk around it. Part of the disk appears to arch over the top.</p>
              <a className="cue" href="#disk">
                Scroll to fall in
                <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 3v13M4.5 10.5 10 16l5.5-5.5" /></svg>
              </a>
            </div>
          </div>
        </section>

        {stops.map((s) => (
          <section key={s.id} className={`stop ${s.side}`} data-stop={s.id}>
            <span id={s.id} className="anchor" />
            <div className="pin">
              <div className="copy">
                <h2><Headline>{s.title}</Headline></h2>
                <p>{s.text}</p>
                {s.id === 'time' && <Clocks />}
                <p className="sr">Picture: {s.see}</p>
                <a className="source" href={s.source[1]}>Source: {s.source[0].split(':')[0]}<span className="sr">,{s.source[0].split(':')[1]}</span></a>
              </div>
            </div>
          </section>
        ))}

        <section className="stop inside" data-stop="inside">
          <span id="inside" className="anchor" />
          <div className="pin"><Choose /></div>
        </section>

        <section className="stop end" data-stop="end">
          <div className="pin">
            <div className="copy">
              <h2><Headline>Only the page lets you out.</Headline> <span className="line"><Headline>Nothing that crosses a real horizon comes back.</Headline></span></h2>
              <Yours />
              <p className="sr">Picture: the black hole again from farther away, its disk a long, thin line of light with a glowing halo around the black.</p>
              <div className="actions">
                <a className="button" href="#main">Fall again</a>
                <a className="link" href="#real">What is real here</a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="foot">
        <div id="real">
          <h2>What is real here</h2>
          <p>The light paths are calculated for a black hole that does not spin. The gas, the stars and the colours are artistic.</p>
          <p>The ray that circles the hole is drawn in. Its path is right, but you cannot see light that is passing by.</p>
          <p>The clocks compare someone hovering still with someone far away.</p>
          <p>The dark after the horizon is a pause, not a prediction. Someone falling in would still see light from outside.</p>
          <p>The widths and times are worked out from each black hole&rsquo;s mass alone: 4GM/c² for the width and πGM/c³ for the time. Real ones spin, which changes the numbers somewhat.</p>
        </div>
        <nav aria-label="Sources">
          <h2>Where the facts come from</h2>
          {sources.map((g) => (
            <div key={g.about}>
              <h3>{g.about}</h3>
              <ul>{g.links.map(([name, url]) => <li key={url}><a href={url}>{name}</a></li>)}</ul>
            </div>
          ))}
        </nav>
      </footer>
    </>
  );
}
