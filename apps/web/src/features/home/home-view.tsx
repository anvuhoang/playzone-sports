'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n/locale-provider';
import { todayInVietnam } from '@/lib/format';

const WRAP = 'mx-auto w-full max-w-[1320px] px-[clamp(22px,5vw,64px)]';
const KICKER = 'block text-[13px] font-bold uppercase tracking-[0.2em]';
const HEADING =
  'text-[clamp(34px,4.6vw,68px)] font-medium uppercase leading-[1.04] [font-stretch:112%]';
const CTA =
  'inline-flex min-h-13 items-center justify-center border px-9 text-xs font-bold uppercase tracking-[0.2em] transition';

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
  return <img src={src} alt="" loading="lazy" className={`object-cover ${className}`} />;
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

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setTimeout(() => setSlide((current) => (current + 1) % HERO_SLIDES.length), 6000);
    return () => clearTimeout(timer);
  }, [slide]);

  function find(event: FormEvent) {
    event.preventDefault();
    router.push(`/book?sport=${sport}&date=${date}`);
  }

  const label =
    'flex flex-1 basis-44 flex-col text-[11px] uppercase tracking-[0.3em] text-gold sm:mr-6 sm:border-r sm:border-white/20 sm:pr-6';
  const control = 'w-full bg-transparent py-1 text-lg normal-case tracking-normal text-white';

  return (
    <section className="relative flex min-h-[max(700px,100svh)] flex-col justify-end overflow-clip bg-ink text-white">
      {HERO_SLIDES.map((item, index) => (
        <img
          key={item.slug}
          src={item.photo}
          alt=""
          className={`absolute inset-0 size-full object-cover transition-opacity duration-[2000ms] ${
            index === slide ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(13_13_12/0.72),rgb(13_13_12/0.2)_70%),linear-gradient(0deg,rgb(13_13_12/0.94),rgb(13_13_12/0.3)_60%,rgb(13_13_12/0.6))]" />

      <div className={`relative ${WRAP} pt-32`}>
        <h1 className="text-[clamp(38px,7.4vw,112px)] uppercase leading-[1.04] [font-stretch:112%]">
          <span className="block font-normal">{t.site.heroTop}</span>
          <span className="block font-bold">{t.site.heroBottom}</span>
        </h1>
        <p className="mb-10 mt-6 max-w-[44ch] text-lg">{t.site.lead}</p>
        <form onSubmit={find} className="flex flex-wrap gap-y-3 border-y border-white/30 py-3.5">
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
            className="min-h-11 flex-1 border-t border-white/20 pt-3 text-left text-[0px] uppercase tracking-[0.3em] text-white/70 aria-pressed:border-gold aria-pressed:text-white sm:text-[11px]"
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
            {item.value}
          </strong>
          {item.label}
        </p>
      ))}
    </div>
  );
}

function Introduction() {
  const t = useT();

  return (
    <>
      <section className={`${WRAP} py-[clamp(80px,12vw,180px)] text-center`}>
        <span className={`${KICKER} mb-5 text-gold-dark`}>{t.site.clubKicker}</span>
        <p className="mx-auto max-w-[24ch] text-[clamp(28px,4vw,58px)] uppercase leading-[1.3] [font-stretch:112%]">
          {t.site.say}
        </p>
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
        <div className="border-l-4 border-gold bg-gold/10 p-5 md:col-start-10 md:col-end-13 md:self-center">
          <span className={`${KICKER} mb-3 text-gold-dark`}>{t.site.desk}</span>
          <p className="text-sm">{t.site.deskText}</p>
        </div>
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
    <figure className={className}>
      <Photo src={photo} className={`w-full ${height}`} />
      <figcaption className="flex flex-wrap justify-between gap-4 border-b border-line py-4 text-sm text-muted">
        <b className="text-xs uppercase tracking-[0.3em] text-ink">{title}</b>
        <span>{text}</span>
      </figcaption>
    </figure>
  );
}

function Sports() {
  const t = useT();

  return (
    <section id="sports" className="scroll-mt-16 bg-ink py-28 text-white">
      <div className={WRAP}>
        <span className={`${KICKER} mb-5 text-gold`}>{t.site.disciplines}</span>
        <h2 className={HEADING}>{t.site.chooseSport}</h2>
        <div className="mt-11 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-7 md:grid-cols-3">
          {SPORT_TILES.map((item) => (
            <Link key={item.slug} href={`/book?sport=${item.slug}`} className="group">
              <div className="aspect-[3/4] overflow-clip">
                <Photo
                  src={item.photo}
                  className="size-full transition duration-1000 group-hover:scale-105"
                />
              </div>
              <h3 className="border-b border-white/20 pb-3 pt-5 text-lg uppercase group-hover:border-gold group-hover:text-gold sm:text-[22px]">
                {t.sports[item.key]}
              </h3>
              <p className="mt-2.5 text-[13px] text-white/60">{t.site.sportNotes[item.key]}</p>
            </Link>
          ))}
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
            className={`absolute inset-0 size-full transition-opacity duration-1000 ${
              index === active ? 'opacity-100' : 'opacity-0'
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

function Banner({ photo, children }: { photo: string; children: ReactNode }) {
  return (
    <section className="relative overflow-clip bg-ink py-[clamp(120px,18vw,220px)] text-center text-white">
      <Photo src={photo} className="absolute inset-0 size-full" />
      <div className="absolute inset-0 bg-ink/65" />
      <div className={`relative ${WRAP}`}>{children}</div>
    </section>
  );
}

function Night() {
  const t = useT();

  return (
    <Banner photo="/sports/mini-football.jpg">
      <h2 className="text-[clamp(38px,7vw,108px)] font-light uppercase leading-[1.04] [font-stretch:112%]">
        {t.site.nightTop}
        <br />
        {t.site.nightBottom}
      </h2>
      <p className="mt-5">{t.site.nightText}</p>
    </Banner>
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
            <div key={tier.name} className="border-l border-white/20 px-5 py-11 md:px-7">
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

  return (
    <Banner photo="/photos/bas2.jpg">
      <h2 className={HEADING}>{t.site.waiting}</h2>
      <p className="mb-10 mt-6">{t.site.fillsUp}</p>
      <Link href="/book" className={`${CTA} border-gold bg-gold text-ink hover:bg-gold/85`}>
        {t.site.bookCourt}
      </Link>
    </Banner>
  );
}
