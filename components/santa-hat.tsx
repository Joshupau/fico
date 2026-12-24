// Fico's Santa hat for the Christmas look (utils/holiday.ts). One drawing in the logo's own 512 x 512
// frame, so it lands on the same spot over the app icon image and inside the launch splash.

/** The hat's shapes, in the logo's 512 frame. Plain SVG markup so the static splash can use it too. */
export const SANTA_HAT_SHAPES = `<defs>
<linearGradient id="sh-red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF5A6A"/><stop offset=".55" stop-color="#E02B45"/><stop offset="1" stop-color="#A3132B"/></linearGradient>
<linearGradient id="sh-fur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D9E4F2"/></linearGradient>
</defs>
<path d="M152 304C150 236 196 172 274 152C330 138 380 156 404 196C384 188 360 190 344 204C360 236 366 270 366 304Z" fill="url(#sh-red)"/>
<path d="M190 292C196 238 232 194 286 176" fill="none" stroke="#FF8D99" stroke-width="10" stroke-linecap="round" opacity=".6"/>
<path d="M300 300C318 262 334 228 344 204" fill="none" stroke="#8A0E22" stroke-width="10" stroke-linecap="round" opacity=".35"/>
<g transform="rotate(-5 258 306)">
<rect x="126" y="280" width="264" height="54" rx="27" fill="url(#sh-fur)"/>
<g fill="#C8D6E8" opacity=".9"><circle cx="160" cy="318" r="7"/><circle cx="206" cy="324" r="6"/><circle cx="258" cy="320" r="7"/><circle cx="310" cy="324" r="6"/><circle cx="354" cy="316" r="7"/></g>
<path d="M150 292H366" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".9"/>
</g>
<circle cx="404" cy="214" r="32" fill="url(#sh-fur)"/>
<g fill="#C8D6E8"><circle cx="394" cy="228" r="6"/><circle cx="416" cy="218" r="5"/></g>
<circle cx="394" cy="202" r="9" fill="#fff"/>`

/**
 * The hat over a square Fico logo image. Put it inside the logo's box (which is `relative`): it fills
 * the box, so it sits on Fico's head whatever the size.
 */
export function SantaHat({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      aria-hidden="true"
      focusable="false"
      className={className ?? 'pointer-events-none absolute inset-0 h-full w-full'}
      dangerouslySetInnerHTML={{ __html: SANTA_HAT_SHAPES }}
    />
  )
}
