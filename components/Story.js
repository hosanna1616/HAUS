'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import Lenis from 'lenis';
import Nav from './Nav';
import ShopCard from './ShopCard';
import { PRODUCTS } from '@/lib/products';
import { FRAME_COUNT, loadOrder, nearestLoaded, connectionTier } from '@/lib/film';
import { startStory } from './story-engine';

const Arrow = () => <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const Slide = () => (
  <div className="slide rv" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12h16M14 6l6 6-6 6" /></svg><b /></div>
);
const Crumb = ({ here, className = 'crumb', style }) => (
  <div className={className} style={style}><span>Home</span><i /><span>{here}</span></div>
);
const Picture = ({ id, name, priority }) => (
  <img className="media" id={id} alt="" src={`/media/${name}-960.webp`}
    srcSet={`/media/${name}-960.webp 960w, /media/${name}-1600.webp 1600w`} sizes="(max-width: 820px) 220vw, 100vw"
    fetchPriority={priority ? 'high' : 'low'} loading={priority ? 'eager' : 'lazy'} decoding="async" />
);

export default function Story() {
  useEffect(() => startStory({ Lenis, FRAME_COUNT, loadOrder, nearestLoaded, connectionTier }), []);
  return (
    <main id="story">
      <Nav />
      <div id="film"><canvas id="cf" /><div className="fade" id="fdf" style={{ zIndex: 1 }} /></div>

      <section className="sec" id="s1">
        <div className="stage">
          <Picture id="still1" name="hero" priority />
          <div className="fade" id="fd1" style={{ zIndex: 3 }} />
          <video className="media" id="loop1" muted loop playsInline preload="none" />
          <div id="word" aria-hidden="true"><div className="w w1"><em>S</em><span>tone</span></div><div className="w w2">ground</div></div>
        </div>
        <div id="hero-text">
          <div className="frame" id="f1">
            <Crumb here="Mill" className="crumb rv" />
            <h1 className="big calm rv">CALM</h1>
            <div className="big mill rv">MILL</div>
            <p className="copy rv">Traditional tools. Modern rituals.<br />The purest matcha, made from<br />simple ingredients and a slower<br />kind of time.</p>
            <div className="cta rv"><a className="pill" href="#s3">Shop now</a><a className="circ" href="#s2" aria-label="Next"><Arrow /></a></div>
            <Slide />
          </div>
        </div>
      </section>

      <section className="sec" id="s2">
        <Picture id="still2" name="pour" />
        <div className="frame" id="f2" style={{ zIndex: 4 }}>
          <Crumb here="Pour" />
          <div className="big matcha">Matcha</div>
          <div className="big mill pourw">POUR</div>
          <svg className="arrow" viewBox="0 0 150 40"><path d="M2 28 C40 25 90 22 135 18" /><path d="M118 6 L138 18 L121 31 Z" style={{ fill: 'var(--ink)' }} /></svg>
          <p className="copy">Hot water. Fine powder.<br />A moment of green<br />in your day.</p>
          <div className="cta"><a className="pill" href="#s3">Shop now</a><a className="circ" href="#s3" aria-label="Next"><Arrow /></a></div>
          <Slide />
        </div>
      </section>

      <section className="sec" id="s3">
        <div className="stage">
          <div id="sipwrap">
            <Picture id="still3" name="sip" />
            <video className="media" id="loop3" style={{ zIndex: 1 }} muted loop playsInline preload="none" />
            <div className="fade" id="fd3" style={{ zIndex: 2 }} />
            <div className="frame" id="f3" style={{ zIndex: 2 }}>
              <Crumb here="Sip" />
              <div className="big mill sip1">SIP</div>
              <div className="big siplight sip2">SIP</div>
            </div>
          </div>
          <div id="shop">
            <Picture id="shopimg" name="shop" />
            <div className="frame" id="f4" style={{ zIndex: 2 }}>
              <Crumb here="Shop" className="crumb bz" style={{ '--d': '0s' }} />
              <svg className="swoosh" viewBox="0 0 560 230">
                <path className="ln" pathLength="1" d="M330 36 C400 0 470 20 440 58 C400 104 300 92 250 128 C200 164 120 170 70 192" />
                <path className="st" style={{ '--d': '.55s' }} d="M378 30 l3 -9 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3z" />
                <path className="st" style={{ '--d': '.75s' }} d="M72 182 l3 -10 l3 10 l10 3 l-10 3 l-3 10 l-3 -10 l-10 -3z" />
                <path className="st" style={{ '--d': '.6s' }} d="M532 88 l5 -22 l5 22 l20 5 l-20 5 l-5 22 l-5 -22 l-20 -5z" />
              </svg>
              <h2 className="head">
                <span className="wd bz" style={{ '--d': '0s' }}>FIND</span><br />
                <span className="wd bz" style={{ '--d': '.08s' }}>YOUR</span> <span className="wd bz" style={{ '--d': '.16s' }}>BOWL</span>
              </h2>
              <Link className="pill bz shopnow" style={{ '--d': '.12s', position: 'absolute' }} href="/checkout">Checkout</Link>
              <div className="cards">
                {PRODUCTS.map((p, i) => <ShopCard key={p.id} product={p} className={`c${i + 1}`} delay={i === 0 || i === 3 ? '.08s' : '.16s'} />)}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
