import { PullCord } from 'pullcord';
import 'pullcord/pullcord.css';
import { useEffect, useState } from 'react';
import type { NavCopy } from '@/i18n';
import { HINT_DELAY, useUntilScroll } from '@/hooks/use-until-scroll';

const isDark = () => document.documentElement.classList.contains('dark');

const ThemeCord = ({ copy }: { copy: NavCopy }) => {
  // the inline script in layout.astro already picked the theme before paint;
  // read it after mount so the server render stays deterministic
  const [dark, setDark] = useState(false);
  // the cord falls with the hero's second beat, not on its own clock
  const [dropped, setDropped] = useState(false);
  // the ring around the knob says it can be pulled, until the page moves or it is pulled
  const [pulledOnce, setPulledOnce] = useState(false);
  const still = useUntilScroll();
  const [ready, setReady] = useState(false);

  useEffect(() => setDark(isDark()), []);

  useEffect(() => {
    let timer = 0;
    const drop = () => {
      setDropped(true);
      // the hint comes in with the hero's, after everything else
      timer = window.setTimeout(() => setReady(true), HINT_DELAY);
    };
    if (document.documentElement.dataset.heroStage === '2') drop();
    else addEventListener('hero:stage2', drop, { once: true });
    return () => {
      removeEventListener('hero:stage2', drop);
      clearTimeout(timer);
    };
  }, []);

  if (!dropped) return null;

  const flip = () => {
    // no css transitions for this one change: the projects stage eases its
    // colours over 900ms, and under the spreading circle that read as a fade
    const still = document.createElement('style');
    still.textContent = '*,*::before,*::after{transition:none!important}';
    document.head.append(still);
    // the MutationObserver in layout.astro persists this to localStorage
    document.documentElement.classList.toggle('dark');
    setDark(isDark());
    // the new colours are computed while the transitions are off
    getComputedStyle(document.body).color;
    setTimeout(() => still.remove(), 1);
  };

  const pull = () => {
    setPulledOnce(true);
    if (!('startViewTransition' in document) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return flip();
    }
    // the new theme spreads out from the knob, like light from the lamp switch
    const knob = document.querySelector('.pullcord-knob')!.getBoundingClientRect();
    const x = knob.left + knob.width / 2;
    const y = knob.top + knob.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(flip).ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`],
          // skiper26's blur option: the new theme comes into focus as it spreads
          filter: ['blur(8px)', 'blur(4px)', 'blur(0px)'],
        },
        { duration: 1200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  };

  // PullCord doesn't forward data-cursor; the wrapper is the cursor's closest hit
  const hint = ready && still && !pulledOnce;

  return (
    <>
    {/* the cord's own box (64px wide, knob at y 176), on the same right edge,
        so the ring sits on the knob at rest; it can't catch the pointer */}
    <div
      aria-hidden
      className={`pointer-events-none fixed top-0 right-[calc(100%-7rem)] z-30 w-16 text-white mix-blend-difference transition-opacity duration-700 lg:right-28 ${hint ? '' : 'opacity-0'}`}
    >
      <span className='absolute top-[154px] left-[10px] size-11 animate-pulse rounded-full border border-current' />
      {/* origin on the knob. The text sits below the hero's nav and in towards
          the middle of the screen, which is left of the cord from lg and right
          of it below; the arrow runs out of it and climbs beside the nav, not
          across it, into the ring from straight below */}
      <div className='absolute top-[176px] left-8'>
        <svg
          width='160'
          height='180'
          viewBox='0 0 160 180'
          fill='none'
          stroke='currentColor'
          strokeWidth='1.25'
          strokeLinecap='round'
          strokeLinejoin='round'
          className='absolute top-3.5 left-[-8px] -scale-x-100 overflow-visible lg:left-[-152px] lg:scale-x-100'
        >
          {/* straight down from the ring, 46px clear of the nav's edge, and
              only bends towards the text once it is below the nav */}
          <path d='M20 170 C110 170 151 150 151 90 L151 14' />
          <path d='M146.5 20 L151 14 L155.5 20' />
        </svg>
        <span className='absolute top-[184px] left-[140px] -translate-y-1/2 whitespace-nowrap text-xs font-bold lg:right-[140px] lg:left-auto'>
          {copy.theme.hint}
        </span>
      </div>
    </div>
    <div data-cursor={copy.cursor.theme}>
      <PullCord
        onPull={pull}
        // the cord reads like a lamp switch: pulled = light on
        pulled={!dark}
        ariaLabel={copy.theme.toggle}
        className={
          // below lg the hero's right edge belongs to its nav — the menu button
          // on a phone, the links on a tablet — so the cord hangs on the left
          // gutter there instead; z-30 is above the hero content and its nav,
          // below the sticky pill and the menu
          '[--pullcord-right:calc(100%-7rem)] lg:[--pullcord-right:7rem] [--pullcord-z:30] [--pullcord-ink:var(--color-muted-foreground)]'
        }
      />
    </div>
    </>
  );
};

export default ThemeCord;
