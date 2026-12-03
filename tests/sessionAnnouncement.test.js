import { describe, it, expect } from 'vitest';
import { buildSessionAnnouncement, formatDate, formatTimeRange, ordinal } from '../frontend/src/lib/sessionAnnouncement.js';

const thursday = {
  id: 's6ae583ae3bf',
  date: '2026-12-03',
  time: '20:00 - 22:00',
  title: 'Thursday evening Pickleball with DoC',
  description: '',
  price: '300.00',
  max_slots: 14,
  beginner_slots: 4,
  event_type: 'regular',
  venue: 'Play Mania',
};

describe('session announcement', () => {
  it('formats dates and times like the group posts', () => {
    expect(formatDate('2026-12-03')).toBe('Thursday, Dec 3rd');
    expect(formatDate('2026-12-01')).toBe('Tuesday, Dec 1st');
    expect(formatDate('2026-12-12')).toBe('Saturday, Dec 12th');
    expect(formatTimeRange('20:00 - 22:00')).toBe('8:00 PM – 10:00 PM');
    expect(formatTimeRange('07:00 - 09:00')).toBe('7:00 AM – 9:00 AM');
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd']);
  });

  it('matches the usual Thursday announcement', () => {
    const text = buildSessionAnnouncement(thursday, {
      venue: { name: 'Play Mania', address: 'NMKRV COLLEGE,  Jaya Nagar 1st Block, Bengaluru' },
      upis: [
        { label: 'UPI ID 01', upi_id: '9481926889@indie' },
        { label: 'UPI ID 02', upi_id: 'Harshitha.c.1@superyes' },
      ],
    });
    expect(text).toBe([
      'Thursday evening Pickleball with DoC',
      '',
      "Midweek games, good rallies, and the perfect way to unwind after work. Whether you're new to pickleball or play regularly, come join us for some fun social doubles.",
      '',
      '📍 Play Mania - NMKRV COLLEGE, Jaya Nagar 1st Block',
      '📅 Thursday, Dec 3rd',
      '⏰ 8:00 PM – 10:00 PM',
      '',
      'Format:',
      '* 15 mins warm-up & drills',
      '* Rotating partner doubles games (3 courts)',
      '',
      'Entry: ₹300 per head',
      'UPI ID 01: 9481926889@indie',
      'UPI ID 02: Harshitha.c.1@superyes',
      '',
      'Max 14ppl (4 Beginners + 10 Intermediate)',
      ' - Beginner (Getting started - Max 4ppl)',
      ' - Intermediate (Regular players - Max 10ppl)',
      '',
      'Please use the form to reserve your slot and share a screenshot once payment is completed to confirm your slot.',
      '',
      '📝 Registration form: https://www.dinkovercoffee.com/events?session=s6ae583ae3bf',
    ].join('\n'));
  });

  it('uses the session description when set, and handles free sessions without a beginner split', () => {
    const text = buildSessionAnnouncement({ ...thursday, description: 'Bring a friend!', price: 0, beginner_slots: 0, max_slots: 10 }, { upis: [{ label: 'UPI ID 01', upi_id: 'x@y' }] });
    expect(text).toContain('\nBring a friend!\n');
    expect(text).toContain('Entry: Free');
    expect(text).not.toContain('UPI ID 01');
    expect(text).toContain('Max 10ppl\n');
    expect(text).toContain('Please use the form to reserve your slot.\n');
    expect(text).toContain('📍 Play Mania\n');
  });

  it('falls back to a day/time heading when the session has no title', () => {
    const text = buildSessionAnnouncement({ ...thursday, title: '', date: '2026-12-06', time: '07:00 - 09:00' });
    expect(text.split('\n')[0]).toBe('Sunday morning Pickleball with DoC');
    expect(text).toContain('Start the weekend right');
  });
});
