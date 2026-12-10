// Group photos from sessions, newest first. To add one:
//   1. Save it in frontend/public/gallery/ as a JPEG, about 1600px on the
//      long side, quality ~82, with location data stripped (phone photos
//      carry GPS; re-saving through an image tool usually drops it).
//   2. Add a line below. `alt` says who/what is in it for screen readers.
//      Optional: `date` (YYYY-MM-DD) and `place` add a caption; `pos` is the
//      CSS object-position that keeps faces in frame when the tile crops a
//      tall photo (e.g. '50% 65%' = a bit below centre).
// Desktop shows the first five (the first one big); phones swipe through
// all of them. The landing page hides the gallery while this
// list is empty.
export const GALLERY = [
  { src: '/gallery/crew-06.jpg', alt: 'Twenty players on a sunny court in daylight, the winners holding up medals and trophies' },
  { src: '/gallery/crew-01.jpg', alt: 'Twenty-odd players under the floodlights after a night session, some kneeling with paddles, one holding up a medal', pos: '50% 62%' },
  { src: '/gallery/crew-04.jpg', alt: 'Thirteen players grinning on court after games, a few crouched in front with paddles' },
  { src: '/gallery/crew-02.jpg', alt: 'A row of eleven players on court at night, paddles in hand', pos: '50% 68%' },
  { src: '/gallery/crew-05.jpg', alt: 'Fourteen players in two rows in front of the Court 2 fence, peace signs and paddles out' },
  { src: '/gallery/crew-03.jpg', alt: 'Thirteen players in flip-flops after a late session, a couple flashing peace signs', pos: '50% 60%' },
]
