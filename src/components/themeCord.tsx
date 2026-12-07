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
      {/* origin on the knob. From lg the text sits below the hero's nav, left
          of the cord, and the arrow climbs beside the nav, not across it, into
          the ring from straight below. Below lg the cord hangs on the left
          gutter with nothing beside it, so the text sits right of the ring
          with a short arrow back to it */}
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
          className='absolute top-3.5 left-[-152px] hidden overflow-visible lg:block'
        >
          {/* straight down from the ring, 46px clear of the nav's edge, and
              only bends towards the text once it is below the nav */}
          <path d='M20 170 C110 170 151 150 151 90 L151 14' />
          <path d='M146.5 20 L151 14 L155.5 20' />
        </svg>
        <svg
          width='44'
          height='12'
          viewBox='0 0 44 12'
          fill='none'
          stroke='currentColor'
          strokeWidth='1.25'
          strokeLinecap='round'
          strokeLinejoin='round'
          className='absolute top-[-6px] left-[28px] overflow-visible lg:hidden'
        >
          <path d='M44 9 C30 9 16 6 2 6' />
          <path d='M7.5 1.5 L2 6 L7.5 10.5' />
        </svg>
        <span className='absolute top-0 left-[80px] -translate-y-1/2 whitespace-nowrap text-xs font-bold lg:top-[184px] lg:right-[140px] lg:left-auto'>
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
