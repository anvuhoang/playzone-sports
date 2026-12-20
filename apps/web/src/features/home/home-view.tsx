'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { clamp, CountUp, prefersCalm, Reveal, useScroll } from '@/components/motion';
import { useT } from '@/i18n/locale-provider';
import { todayInVietnam } from '@/lib/format';

const WRAP = 'mx-auto w-full max-w-[1320px] px-[clamp(22px,5vw,64px)]';
const KICKER = 'block text-[13px] font-bold uppercase tracking-[0.2em]';
const HEADING =
  'text-[clamp(34px,4.6vw,68px)] font-medium uppercase leading-[1.04] [font-stretch:112%]';
const CTA =
  'wipe inline-flex min-h-13 items-center justify-center border px-9 text-xs font-bold uppercase tracking-[0.2em] transition';

const HERO_SLIDES = [
  { slug: 'badminton', photo: '/sports/badminton.jpg', key: 'badminton' },
  { slug: 'swimming', photo: '/sports/swimming.jpg', key: 'swimming' },
  { slug: 'tennis', photo: '/photos/ten3.jpg', key: 'tennis' },
  { slug: 'basketball', photo: '/sports/basketball.jpg', key: 'basketball' },
  { slug: 'volleyball', photo: '/sports/volleyball.jpg', key: 'volleyball' },
] as const;

const SPORT_TILES = [
  { slug: 'badminton', key: 'badminton', photo: '/photos/bad2.jpg' },
  { slug: 'mini-football', key: 'miniFootball', photo: '/photos/soc4.jpg' },
  { slug: 'pickleball', key: 'pickleball', photo: '/photos/pic2.jpg' },
  { slug: 'tennis', key: 'tennis', photo: '/photos/ten4.jpg' },
  { slug: 'basketball', key: 'basketball', photo: '/photos/bas3.jpg' },
  { slug: 'volleyball', key: 'volleyball', photo: '/photos/vol3.jpg' },
  { slug: 'swimming', key: 'swimming', photo: '/photos/swi4.jpg' },
] as const;

const STEP_PHOTOS = ['/sports/tennis.jpg', '/sports/pickleball.jpg', '/photos/vol2.jpg'];

function Photo({ src, className = '' }: { src: string; className?: string }) {
  return <img src={src} alt="" className={`object-cover ${className}`} />;
}

export function HomeView() {
  return (
    <>
      <Hero />
      <Stats />
      <Introduction />
      <Sports />
      <HowItWorks />
      <Night />
      <Club />
      <CallToAction />
    </>
  );
}

function Hero() {
  const t = useT();
  const router = useRouter();
  const [slide, setSlide] = useState(0);
  const [sport, setSport] = useState<string>('badminton');
  const [date, setDate] = useState(todayInVietnam);
  const photos = useRef<HTMLDivElement>(null);
  const [time, setTime] = useState('18:00');

  useScroll(() => {
    if (!photos.current || prefersCalm() || window.scrollY > window.innerHeight) return;
    photos.current.style.transform = `translateY(${window.scrollY * 0.25}px)`;
  });

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setTimeout(() => setSlide((current) => (current + 1) % HERO_SLIDES.length), 6000);
    return () => clearTimeout(timer);
  }, [slide]);

  function find(event: FormEvent) {
    event.preventDefault();
    router.push(`/book?sport=${sport}&date=${date}&time=${time}`);
  }

  const label =
    'flex flex-1 basis-44 flex-col text-[11px] uppercase tracking-[0.3em] text-gold sm:mr-6 sm:border-r sm:border-white/20 sm:pr-6';
  const control = 'w-full bg-transparent py-1 text-lg normal-case tracking-normal text-white';

  return (
    <section className="relative flex min-h-[max(700px,100svh)] flex-col justify-end overflow-clip bg-ink text-white">
      <div ref={photos} className="absolute inset-x-0 -inset-y-[6%]">
        {HERO_SLIDES.map((item, index) => (
          <img
            key={item.slug}
            src={item.photo}
            alt=""
            className={`absolute inset-0 size-full object-cover [transition:opacity_2s,transform_9s_linear] ${
              index === slide ? 'scale-110 opacity-100' : 'opacity-0'
            }`}
          />
        ))}
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(13_13_12/0.72),rgb(13_13_12/0.2)_70%),linear-gradient(0deg,rgb(13_13_12/0.94),rgb(13_13_12/0.3)_60%,rgb(13_13_12/0.6))]" />

      <div className={`relative ${WRAP} pt-32`}>
        <h1 className="text-[clamp(38px,7.4vw,112px)] uppercase leading-[1.04] [font-stretch:112%]">
          <span className="block overflow-clip pt-[0.12em] font-normal">
            <i className="line-up not-italic">{t.site.heroTop}</i>
          </span>
          <span className="block overflow-clip pt-[0.12em] font-bold">
            <i className="line-up not-italic [animation-delay:0.18s]">{t.site.heroBottom}</i>
          </span>
        </h1>
        <p className="rise mb-10 mt-6 max-w-[44ch] text-lg [animation-delay:0.5s]">{t.site.lead}</p>
        <form
          onSubmit={find}
          className="rise flex flex-wrap gap-y-3 border-y border-white/30 py-3.5 [animation-delay:0.7s]"
        >
          <label className={label}>
            {t.site.sport}
            <select
              value={sport}
              onChange={(event) => setSport(event.target.value)}
              className={control}
            >
              {SPORT_TILES.map((item) => (
                <option key={item.slug} value={item.slug} className="text-ink">
                  {t.sports[item.key]}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            {t.site.date}
            <input
              type="date"
              value={date}
              min={todayInVietnam()}
              onChange={(event) => setDate(event.target.value)}
              className={`${control} [color-scheme:dark]`}
            />
          </label>
          <label className={label}>
            {t.pages.time}
            <select
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className={control}
            >
              {Array.from(
                { length: 16 },
                (_, index) => `${String(index + 6).padStart(2, '0')}:00`,
              ).map((hour) => (
                <option key={hour} value={hour} className="text-ink">
                  {hour}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className={`${CTA} basis-full border-white bg-white text-ink hover:border-gold hover:bg-gold sm:basis-60`}
          >
            {t.site.find}
          </button>
        </form>
      </div>

      <div className={`relative ${WRAP} flex gap-5 pb-6 pt-4`}>
        {HERO_SLIDES.map((item, index) => (
          <button
            key={item.slug}
            type="button"
            aria-pressed={index === slide}
            onClick={() => setSlide(index)}
            className="slide-mark relative min-h-11 flex-1 border-t border-white/20 pt-3 text-left text-[0px] uppercase tracking-[0.3em] text-white/70 aria-pressed:text-white sm:text-[11px]"
          >
            {t.sports[item.key]}
          </button>
        ))}
      </div>
    </section>
  );
}

function Stats() {
  const t = useT();

  return (
    <div className={`${WRAP} grid grid-cols-2 gap-y-11 border-b border-line py-18 md:grid-cols-4`}>
      {t.site.stats.map((item) => (
        <p
          key={item.label}
          className="border-l border-line px-4 text-xs uppercase leading-7 tracking-[0.2em] text-muted md:px-7"
        >
          <strong className="mb-2 block text-[clamp(44px,5vw,76px)] font-extralight leading-none tracking-normal text-ink">
            <CountUp value={item.value} />
          </strong>
          {item.label}
        </p>
      ))}
    </div>
  );
}

/** Each word darkens as it is scrolled up the screen. */
function Statement({ text }: { text: string }) {
  const line = useRef<HTMLParagraphElement>(null);

  useScroll(() => {
    line.current?.querySelectorAll('span').forEach((word) => {
      const lit = word.getBoundingClientRect().top < window.innerHeight * 0.72;
      word.style.color = lit || prefersCalm() ? '' : '#c9c7c0';
    });
  });

  return (
    <p
      ref={line}
      className="mx-auto max-w-[24ch] text-[clamp(28px,4vw,58px)] uppercase leading-[1.3] [font-stretch:112%]"
    >
      {text.split(' ').map((word, index) => (
        <span key={index} className="transition-colors duration-500">
          {word}{' '}
        </span>
      ))}
    </p>
  );
}

function Introduction() {
  const t = useT();

  return (
    <>
      <section className={`${WRAP} py-[clamp(80px,12vw,180px)] text-center`}>
        <span className={`${KICKER} mb-5 text-gold-dark`}>{t.site.clubKicker}</span>
        <Statement text={t.site.say} />
      </section>

      <section
        className={`${WRAP} grid items-end gap-x-6 gap-y-14 pb-[clamp(80px,12vw,180px)] md:grid-cols-12 md:gap-y-24`}
      >
        <Figure
          className="md:col-start-1 md:col-end-8"
          height="h-80 md:h-[620px]"
          photo="/photos/bad3.jpg"
          title={t.site.indoor}
          text={t.site.indoorText}
        />
        <Figure
          className="md:col-start-9 md:col-end-13 md:mt-36 md:self-start"
          height="h-80 md:h-[520px]"
          photo="/sports/swimming.jpg"
          title={t.site.pool}
          text={t.site.poolText}
        />
        <Figure
          className="md:col-start-3 md:col-end-9"
          height="h-80 md:h-[460px]"
          photo="/sports/tennis.jpg"
          title={t.site.outdoor}
          text={t.site.outdoorText}
        />
        <Reveal className="border-l-4 border-gold bg-gold/10 p-5 md:col-start-10 md:col-end-13 md:self-center">
          <span className={`${KICKER} mb-3 text-gold-dark`}>{t.site.desk}</span>
          <p className="text-sm">{t.site.deskText}</p>
        </Reveal>
      </section>
    </>
  );
}

function Figure({
  photo,
  title,
  text,
  className,
  height,
}: {
  photo: string;
  title: string;
  text: string;
  className: string;
  height: string;
}) {
  return (
    <Reveal className={className}>
      <figure>
        <div className={`frame overflow-clip ${height}`}>
          <Photo src={photo} className="size-full" />
        </div>
        <figcaption className="flex flex-wrap justify-between gap-4 border-b border-line py-4 text-sm text-muted">
          <b className="text-xs uppercase tracking-[0.3em] text-ink">{title}</b>
          <span>{text}</span>
        </figcaption>
      </figure>
    </Reveal>
  );
}

/**
 * The section stays on screen while scrolling down moves the row sideways. On small or short
 * screens, and for people who ask for less motion, it is an ordinary sideways scroller.
 */
function Sports() {
  const t = useT();
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useScroll(() => {
    const rail = section.current;
    const row = track.current;
    if (!rail || !row) return;
    const plain = prefersCalm() || window.innerWidth < 860 || window.innerHeight < 620;
    const distance = plain ? 0 : Math.max(0, row.scrollWidth - window.innerWidth);
    rail.dataset.pinned = String(distance > 0);
    rail.style.height = distance ? `${window.innerHeight + distance}px` : '';
    row.style.transform = distance
      ? `translateX(${-clamp(-rail.getBoundingClientRect().top / distance) * distance}px)`
      : '';
  });

  return (
    <section id="sports" ref={section} className="group/rail scroll-mt-16 bg-ink text-white">
      <div className="flex flex-col justify-center gap-10 py-24 group-data-[pinned=true]/rail:sticky group-data-[pinned=true]/rail:top-0 group-data-[pinned=true]/rail:h-screen group-data-[pinned=true]/rail:overflow-clip group-data-[pinned=true]/rail:pb-0 group-data-[pinned=true]/rail:pt-14">
        <div className={`${WRAP} flex flex-wrap items-end justify-between gap-6`}>
          <div>
            <span className={`${KICKER} mb-5 text-gold`}>{t.site.disciplines}</span>
            <h2 className={HEADING}>{t.site.chooseSport}</h2>
          </div>
          <p className="text-sm text-white/60">{t.site.explore}</p>
        </div>
        <div className="overflow-x-auto group-data-[pinned=true]/rail:overflow-x-visible">
          <div ref={track} className="flex w-max gap-7 px-[clamp(22px,5vw,64px)]">
            {SPORT_TILES.map((item) => (
              <Link
                key={item.slug}
                href={`/book?sport=${item.slug}`}
                className="zoom group w-[clamp(250px,24vw,360px)] flex-none"
              >
                <div className="h-[min(52vh,500px)] overflow-clip">
                  <Photo src={item.photo} className="size-full" />
                </div>
                <h3 className="border-b border-white/20 pb-3 pt-5 text-[22px] uppercase transition-colors duration-500 group-hover:border-gold group-hover:text-gold">
                  {t.sports[item.key]}
                </h3>
                <p className="mt-2.5 text-[13px] text-white/60">{t.site.sportNotes[item.key]}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The photo on the left follows the step being read. */
function HowItWorks() {
  const t = useT();
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    list.current?.querySelectorAll('[data-step]').forEach((step) => observer.observe(step));
    return () => observer.disconnect();
  }, []);

  return (
    <section id="how" className={`${WRAP} grid scroll-mt-16 gap-24 pt-28 md:grid-cols-2 md:pt-40`}>
      <div className="sticky top-[12vh] hidden h-[76vh] self-start overflow-clip md:block">
        {STEP_PHOTOS.map((photo, index) => (
          <Photo
            key={photo}
            src={photo}
            className={`absolute inset-0 size-full [transition:opacity_1.3s,transform_2.4s_var(--ease-out-expo)] ${
              index === active ? 'opacity-100' : 'scale-110 opacity-0'
            }`}
          />
        ))}
      </div>
      <div ref={list}>
        {t.site.steps.map((step, index) => (
          <div
            key={step.title}
            data-step={index}
            className={`flex flex-col justify-center pb-16 transition-opacity duration-700 md:min-h-[70vh] md:pb-0 ${
              index === active ? '' : 'md:opacity-25'
            }`}
          >
            <Photo src={STEP_PHOTOS[index]} className="mb-7 h-64 w-full md:hidden" />
            <b className={`${KICKER} text-gold-dark`}>{step.kicker}</b>
            <h3 className="my-5 text-[clamp(28px,3vw,42px)] uppercase [font-stretch:112%]">
              {step.title}
            </h3>
            <p className="max-w-[38ch] text-muted">{step.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The night photo grows from a framed picture to the whole screen as the page scrolls. */
function Night() {
  const t = useT();
  const section = useRef<HTMLElement>(null);
  const picture = useRef<HTMLDivElement>(null);

  useScroll(() => {
    if (!section.current || !picture.current) return;
    const box = section.current.getBoundingClientRect();
    const open = prefersCalm() ? 1 : clamp(-box.top / (box.height - window.innerHeight) / 0.7);
    const side = window.innerWidth < 860 ? 5 : 18;
    picture.current.style.clipPath = `inset(${20 * (1 - open)}% ${side * (1 - open)}%)`;
  });

  return (
    <section ref={section} className="relative h-[220vh] bg-stone">
      <div className="sticky top-0 flex h-screen items-center justify-center overflow-clip text-center text-white">
        <div ref={picture} className="absolute inset-0 [clip-path:inset(20%_18%)]">
          <Photo src="/sports/mini-football.jpg" className="size-full" />
          <div className="absolute inset-0 bg-ink/45" />
        </div>
        <div className={`relative ${WRAP} [text-shadow:0_2px_30px_rgb(0_0_0/0.7)]`}>
          <h2 className="text-[clamp(38px,7vw,108px)] font-light uppercase leading-[1.04] [font-stretch:112%]">
            {t.site.nightTop}
            <br />
            {t.site.nightBottom}
          </h2>
          <p className="mt-5">{t.site.nightText}</p>
        </div>
      </div>
    </section>
  );
}

function Club() {
  const t = useT();

  return (
    <section id="club" className="scroll-mt-16 bg-ink py-[clamp(90px,12vw,170px)] text-white">
      <div className={WRAP}>
        <span className={`${KICKER} mb-5 text-gold`}>{t.site.membership}</span>
        <h2 className={HEADING}>
          {t.site.growTop}
          <br />
          {t.site.growBottom}
        </h2>
        <p className="mt-6 max-w-[52ch] text-white/60">{t.site.growText}</p>
        <div className="mt-20 grid grid-cols-2 border-y border-white/20 md:grid-cols-4">
          {t.site.tiers.map((tier) => (
            <div key={tier.name} className="topline border-l border-white/20 px-5 py-11 md:px-7">
              <h3 className="text-xs uppercase tracking-[0.34em] text-gold">{tier.name}</h3>
              <strong className="mb-2 mt-6 block text-[clamp(48px,6vw,84px)] font-extralight leading-none">
                {tier.off}
              </strong>
              <p className="text-[13px] text-white/60">{tier.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CallToAction() {
  const t = useT();
  const section = useRef<HTMLElement>(null);
  const picture = useRef<HTMLDivElement>(null);

  useScroll(() => {
    if (!section.current || !picture.current || prefersCalm()) return;
    const box = section.current.getBoundingClientRect();
    if (box.top > window.innerHeight || box.bottom < 0) return;
    picture.current.style.transform = `translateY(${(box.top - window.innerHeight / 3) * -0.12}px)`;
  });

  return (
    <section
      ref={section}
      className="relative overflow-clip bg-ink py-[clamp(120px,18vw,220px)] text-center text-white"
    >
      <div ref={picture} className="absolute inset-x-0 -inset-y-[12%]">
        <Photo src="/photos/bas2.jpg" className="size-full" />
      </div>
      <div className="absolute inset-0 bg-ink/65" />
      <Reveal className={`relative ${WRAP}`}>
        <h2 className={HEADING}>{t.site.waiting}</h2>
        <p className="mb-10 mt-6">{t.site.fillsUp}</p>
        <Link href="/book" className={`${CTA} border-gold text-white`}>
          {t.site.bookCourt}
        </Link>
      </Reveal>
    </section>
  );
}
