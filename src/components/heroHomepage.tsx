import { ArrowDown, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Magnetic } from '@/components/ui/magnetic';
import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import HeroNav from '@/components/heroNav';
import { HINT_DELAY, useUntilScroll } from '@/hooks/use-until-scroll';
import type { HeroCopy, NavCopy } from '@/i18n';
import type { Lang } from '@/i18n/langs';
import type { OptimizedImage } from '@/lib/images';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type HeroBackground = {
  landscape: OptimizedImage;
  portrait: OptimizedImage;
};

/** The second beat: the frame closes back in and the rest of the copy arrives.
 *  The pull cord waits for this so it drops with it instead of on its own. */
const STAGE_2 = 'hero:stage2';
const announceStage2 = () => {
  // the attribute covers an island that hydrates after the event already fired
  document.documentElement.dataset.heroStage = '2';
  dispatchEvent(new Event(STAGE_2));
};

const HeroHomepage = ({
  lang,
  copy,
  navCopy,
  intro = true,
  background,
}: {
  lang: Lang;
  copy: HeroCopy;
  navCopy: NavCopy;
  /** false renders the hero in its final state, no entrance animation */
  intro?: boolean;
  background: HeroBackground;
}) => {
  const frame = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  // the scroll hint comes last, a second after the entrance, and leaves at
  // the first scroll
  const [ready, setReady] = useState(false);
  const still = useUntilScroll();

  useEffect(() => {
    let timer = 0;
    const show = () => (timer = window.setTimeout(() => setReady(true), HINT_DELAY));
    if (document.documentElement.dataset.heroStage === '2') show();
    else addEventListener(STAGE_2, show, { once: true });
    return () => {
      removeEventListener(STAGE_2, show);
      clearTimeout(timer);
    };
  }, []);
  const hint = ready && still;

  useGSAP(
    () => {
      if (!intro) {
        announceStage2();
        return;
      }
      const content = '.hero-content';
      // data-intro keeps the hero full-bleed (no frame, no radius) until hydration
      frame.current!.removeAttribute('data-intro');
      section.current!.removeAttribute('data-intro');
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.set([content, '.hero-nav', '.hero-bg'], { autoAlpha: 1 });
        announceStage2();
        return;
      }

      // parallax while the frame scrolls away: every line, button and nav
      // item leaves at its own speed, so the hero comes apart in layers, and
      // the background lags behind them all. Scaled up from its bottom edge,
      // so sliding down never opens a gap at the top
      const leaving = {
        trigger: frame.current,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        invalidateOnRefresh: true,
      };
      gsap.fromTo(
        '.hero-bg',
        { yPercent: 0, scale: 1.15, transformOrigin: '50% 100%' },
        { yPercent: 15, ease: 'none', scrollTrigger: leaving },
      );
      // extra rise, as a share of the frame's height: 0.2 leaves at 1.2x the
      // scroll. Each layer draws its own share from a narrow band, so they
      // leave almost together with a few lagging or running ahead, instead
      // of in order.
      // The intro owns these layers' transform, so the rise rides on the
      // translate property instead, through --rise. Sharing transform, a
      // ScrollTrigger refresh (the load event, inside the intro on a warm F5)
      // reverted it to its state before the intro and wiped the title's start
      // in the middle, which then sat in its corner until its move began
      gsap.utils
        .toArray<HTMLElement>(
          '.hero-content .hero-entry, .hero-title, .hero-nav li, .hero-nav button',
          section.current,
        )
        .forEach((layer) => {
          const share = gsap.utils.random(0.14, 0.2);
          layer.style.setProperty('--rise', '0px');
          // important: GSAP writes translate: none inline with every transform
          layer.classList.add('translate-y-(--rise)!');
          gsap.to(layer, {
            '--rise': () => `${-share * frame.current!.offsetHeight}px`,
            ease: 'none',
            scrollTrigger: leaving,
          });
        });

      const { padding } = getComputedStyle(frame.current!);
      const { borderRadius } = getComputedStyle(section.current!);
      const tl = gsap.timeline();
      // frame + colored background come back together, while the title leaves the center
      tl.fromTo(
        frame.current,
        { padding: 0 },
        { padding, duration: 1.25, ease: 'expo.inOut', clearProps: 'padding' },
        2,
      )
        .fromTo(
          section.current,
          { borderRadius: 0 },
          {
            borderRadius,
            duration: 1.25,
            ease: 'expo.inOut',
            clearProps: 'borderRadius',
          },
          2,
        )
        .from('.hero-bg', { autoAlpha: 0, duration: 5, ease: 'power3.out' }, 2);

      const title = section.current!.querySelector<HTMLElement>('.hero-title')!;
      const rect = title.getBoundingClientRect();

      // the word draws itself: an svg copy is outlined, then filled, and the
      // real text (with its shadow) fades in under the fill to take over
      const word = title.querySelector('text')!;
      const baseline = document.createElement('span');
      baseline.style.cssText = 'display:inline-block;width:0;height:0';
      title.append(baseline);
      word.setAttribute('y', String(baseline.offsetTop));
      baseline.remove();
      const { color, fontSize } = getComputedStyle(title);
      // about the longest glyph outline (the m in DM Serif), so every glyph
      // starts hidden and the last one closes as the stroke tween ends
      const dash = parseFloat(fontSize) * 6;
      gsap.set(word.parentElement, { display: 'block' });
      gsap.set(word, {
        fill: color,
        stroke: color,
        strokeWidth: parseFloat(fontSize) / 60,
        fillOpacity: 0,
        strokeDasharray: dash,
        strokeDashoffset: dash,
      });

      tl.from('.hero-title-text', { autoAlpha: 0, duration: 0.4, ease: 'power3.out' }, 1.67)
        .to(word, { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut' }, 0.5)
        .to(word, { fillOpacity: 1, duration: 0.4, ease: 'power3.out' }, 1.67)
        .set(word.parentElement, { display: 'none' }, 2.07)
        // title starts centered on screen and scaled up, then slides to its place
        .from(
          title,
          {
            x: innerWidth / 2 - (rect.left + rect.width / 2),
            y: innerHeight / 2 - (rect.top + rect.height / 2),
            scale: 1.5,
            duration: 1.25,
            ease: 'expo.inOut',
          },
          2,
        )
        .from(
          '.hero-entry',
          {
            autoAlpha: 0,
            yPercent: 100,
            duration: 1,
            stagger: 0.05,
            ease: 'expo.out',
          },
          2.5,
        );

      tl.call(announceStage2, undefined, 2);

      // from() tweens already hid everything, safe to reveal the wrappers
      gsap.set([content, '.hero-nav'], { autoAlpha: 1 });
    },
    { scope: section },
  );

  return (
    <div
      ref={frame}
      data-intro={intro || undefined}
      // the hero section itself starts below this frame's padding; anchoring to
      // the frame is what actually lands the page back at zero
      id='top'
      className='flex-1 min-w-0 flex p-6 md:p-12 lg:p-24 data-intro:p-0 bg-card'
    >
      <section
        ref={section}
        data-intro={intro || undefined}
        id='heroHomepage'
        className='dark bg-black text-foreground flex-1 rounded-3xl data-intro:rounded-none p-6 md:p-12 lg:p-24 relative overflow-hidden'
      >
        <div className={`hero-bg ${intro ? 'invisible' : ''} absolute inset-0`}>
          {/* art direction, which <Picture> doesn't do: the background lays
              its blobs out per aspect, so a phone gets its own crop */}
          <picture>
            <source
              media='(orientation: landscape)'
              srcSet={background.landscape.srcSet}
              sizes='100vw'
            />
            <img
              src={background.portrait.src}
              srcSet={background.portrait.srcSet}
              sizes='100vw'
              alt=''
              fetchPriority='high'
              className='size-full object-cover'
            />
          </picture>
        </div>

        <HeroNav lang={lang} copy={navCopy} intro={intro} />

        {/* stacked: content sits at the bottom; xl: side by side, still bottom-left */}
        <div className={`hero-content ${intro ? 'invisible' : ''} relative z-10 w-full h-full flex flex-col items-end justify-end gap-y-8 gap-x-4 xl:flex-row xl:justify-start`}>
          <div className='w-full space-y-6 md:space-y-10 xl:w-1/2'>
            {/* the name lives on the heading, where aria-label is allowed, and
                the three lines are hidden: the middle one carries an svg copy
                of itself for the intro, which is not a thing to read out */}
            <h1
              className='font-title text-5xl md:text-7xl text-shadow-lg'
              aria-label={`${copy.title.line1} ${copy.title.line2} ${copy.title.line3}`}
              data-cursor={copy.cursor.title}
            >
              <span aria-hidden='true' className='hero-entry block'>
                {copy.title.line1}
              </span>{' '}
              <span aria-hidden='true' className='hero-title relative block w-fit'>
                <span className='hero-title-text'>{copy.title.line2}</span>
                {intro && (
                  <svg className='absolute inset-0 hidden size-full overflow-visible'>
                    <text x='0'>{copy.title.line2}</text>
                  </svg>
                )}
              </span>{' '}
              <span aria-hidden='true' className='hero-entry block'>
                {copy.title.line3}
              </span>
            </h1>
            <p className='hero-entry opacity-80 font-semibold max-w-lg'>
              {copy.text1}
            </p>
            <div className='flex flex-wrap gap-4'>
              <div className='hero-entry'>
                <Magnetic>
                  <Button
                    asChild
                    variant='secondary'
                    effect='shineHover'
                    size='lg'
                    className='rounded-full'
                  >
                    <a href='#aboutMeHomepage' data-cursor={copy.cursor.about}>
                      {copy.button1}
                      <ArrowRight className='-rotate-45' />
                    </a>
                  </Button>
                </Magnetic>
              </div>
              <div className='hero-entry'>
                <Magnetic>
                  <Button
                    asChild
                    variant='default'
                    effect='pulsating'
                    size='lg'
                    className='rounded-full'
                  >
                    <a href='#contactMeHomepage' data-cursor={copy.cursor.contact}>
                      {copy.button2}
                      <ArrowRight className='-rotate-45' />
                    </a>
                  </Button>
                </Magnetic>
              </div>
            </div>
          </div>
        </div>

        {/* centred, just above the coloured ground's bottom edge, from md; on
            a phone the buttons reach that edge, and a thumb scrolls anyway */}
        <a
          href='#aboutMeHomepage'
          aria-hidden={!hint || undefined}
          tabIndex={hint ? 0 : -1}
          className={`absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-3 text-sm font-bold text-foreground transition-[opacity,translate] duration-700 md:flex ${hint ? '' : 'pointer-events-none translate-y-4 opacity-0'}`}
        >
          <span className='grid size-8 animate-bounce place-items-center rounded-full bg-foreground text-background shadow-lg'>
            <ArrowDown className='size-4' strokeWidth={2.5} />
          </span>
          {copy.scrollHint}
        </a>
      </section>
    </div>
  );
};

export default HeroHomepage;
