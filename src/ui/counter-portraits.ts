import type { KeelVisit } from '../types/adventurer.js'
import type { Language } from '../types/localization.js'
import { message } from '../i18n.js'

/** Match the brass, hair and apron colours used behind the corresponding 3D counter. */
export function counterPortrait(v: KeelVisit | 'sander' | 'mel' | 'leda', outfit?: string): string {
  const captain = v === 'fisher'
  const builder = v === 'boatshop' || v === 'sander'
  const courier = v === 'post'
  const coat =
    outfit ??
    (v === 'mel'
      ? '#8a3c56'
      : v === 'leda'
        ? '#384b7d'
        : v === 'sander'
          ? '#147773'
          : captain
            ? '#237e82'
            : builder
              ? '#284875'
              : courier
                ? '#9c3746'
                : '#975530')
  const hair =
    v === 'mel'
      ? '#f1b34e'
      : v === 'leda'
        ? '#553341'
        : v === 'sander'
          ? '#693227'
          : captain
            ? '#e4ded1'
            : builder
              ? '#233747'
              : courier
                ? '#54302c'
                : '#673624'
  const cap =
    v === 'mel'
      ? '<path d="M23 44Q14 30 21 10L39 33M80 33L99 9Q105 29 94 44" fill="#ffdf91" stroke="#ad671f" stroke-width="3"/><path fill="#ffcb60" d="M20 58Q13 14 59 17Q99 13 102 57L87 41L72 56L64 32L45 53L41 38Z"/><path d="M81 30L87 22L93 30L87 38Z" fill="#ad344c"/>'
      : v === 'leda'
        ? '<path d="M19 48L24 21L53 26L59 12L67 26L98 22L100 51Q54 34 19 48Z" fill="#344075" stroke="#e9b756" stroke-width="4"/><path d="M55 33L61 23L67 33L61 43Z" fill="#a6effb"/>'
        : captain
          ? '<circle cx="60" cy="25" r="16" fill="#e6e1d6" stroke="#827767" stroke-width="3"/><path d="M29 40q33-30 62 0" stroke="#218684" stroke-width="6" fill="none"/>'
          : builder
            ? '<path fill="#cf6339" d="M22 50Q27 13 61 14Q97 16 99 50Q65 29 22 50Z"/><path d="M30 37Q66 24 94 37l-2 7Q61 34 29 44Z" fill="#ffe69b"/><path fill="#c95632" d="M91 40l18-11-6 17 8 13-18-7Z"/>'
            : courier
              ? '<path fill="#9c3746" stroke="#692e37" stroke-width="2" d="M25 43L18 27Q54 8 102 26L93 46Z"/><path d="M20 48Q60 30 98 47Q83 57 55 50Q29 54 20 48Z" fill="#333547"/><path d="M50 24h20v13H50Z" fill="#ffe4a0"/><path d="M51 26l9 6 9-6" fill="none" stroke="#945637" stroke-width="2"/>'
              : '<path d="M24 40Q43 7 89 27L98 49Q60 25 24 40Z" fill="#f6c073"/><path d="M39 27L33 12M46 26l2-17" stroke="#855135" stroke-width="3"/><circle cx="33" cy="11" r="4" fill="#cd5032"/><circle cx="48" cy="10" r="4" fill="#228887"/>'
  return `<svg viewBox="0 0 120 120" aria-hidden="true" width="100%" height="100%">
  <ellipse cx="60" cy="108" rx="39" ry="6" fill="#102032" opacity=".16"/>
  <path d="M24 101q4-25 36-26t36 26q-34 17-72 0Z" fill="${coat}" stroke="#392e30" stroke-width="2"/>
  <path d="M40 85l20 16 21-17" stroke="#ffd783" stroke-width="6" fill="none"/><path d="M60 92l6 7-6 8-6-8Z" fill="#fff1cd"/>
  <circle cx="60" cy="55" r="38" fill="${hair}" stroke="#594032" stroke-width="2"/>
  <path d="M26 58Q37 53 49 34Q58 49 94 55Q98 88 61 89Q23 88 26 58Z" fill="#ffcf98" stroke="#955a3c" stroke-width="2"/>
  <path d="M31 73q33 17 58 0Q81 88 60 88Q38 87 31 73" fill="#e49362" opacity=".32"/>
  <g fill="#283047"><ellipse cx="44" cy="64" rx="4" ry="7"/><ellipse cx="75" cy="64" rx="4" ry="7"/></g>
  <g fill="#fff8d8"><circle cx="43" cy="61" r="1.6"/><circle cx="74" cy="61" r="1.6"/></g>
  <g fill="#f38a6b" opacity=".7"><ellipse cx="36" cy="73" rx="6" ry="3"/><ellipse cx="83" cy="73" rx="6" ry="3"/></g>
  <path d="M55 76q5 5 11 0" stroke="#88482b" fill="none" stroke-linecap="round" stroke-width="2"/>
  ${captain ? '<g fill="none" stroke="#985b27" stroke-width="2"><circle cx="44" cy="66" r="11"/><circle cx="76" cy="66" r="11"/><path d="M55 66q5-5 10 0"/></g>' : ''}${cap}</svg>`
}

/** Named residents share the dialogue bar without impersonating a story companion. */
export function counterSpeaker(l: Language, v: KeelVisit | 'sander' | 'mel' | 'leda'): string {
  switch (v) {
    case 'mel':
      return message(l, 'sail.mel')
    case 'leda':
      return message(l, 'sail.leda')
    case 'sander':
      return message(l, 'lane.sander')
    case 'fisher':
      return message(l, 'field.fisherNPC')
    case 'boatshop':
      return message(l, 'field.boatshopNPC')
    case 'post':
      return message(l, 'field.postNPC')
    case 'loft':
      return message(l, 'field.loftNPC')
  }
}
