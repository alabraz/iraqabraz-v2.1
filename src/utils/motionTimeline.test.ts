import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTACT_SEQUENCE_DURATION,
  HOW_WE_WORK_DURATION,
  HOW_WE_WORK_STAGE_COUNT,
  REACH_CHAPTER_COUNT,
  REACH_TIMELINE_DURATION,
  TEAM_SHOWCASE_DURATION,
  getContactSequenceState,
  getHowWeWorkState,
  getReachTimelineState,
  getTeamShowcaseState,
} from './motionTimeline.ts';

test('getContactSequenceState is deterministic and follows required 10s storyboard beats', () => {
  assert.deepEqual(getContactSequenceState(3.4), getContactSequenceState(3.4));

  const start = getContactSequenceState(0);
  assert.equal(start.phase, 'toggle');
  assert.equal(start.toggleOn, false);
  assert.equal(start.sliderValue, 0);
  assert.equal(start.typedText, '');

  const midSlider = getContactSequenceState(2.2);
  assert.equal(midSlider.phase, 'slider');
  assert.equal(midSlider.toggleOn, true);
  assert.equal(midSlider.ballFree, true);
  assert.ok(midSlider.sliderValue > 10 && midSlider.sliderValue < 100);

  const notifs = getContactSequenceState(5.0);
  assert.equal(notifs.sliderValue, 100);
  assert.equal(notifs.notifications.length, 3);
  assert.deepEqual(
    notifs.notifications.map((n) => `${n.title} - ${n.body}`),
    [
      'Slider - Reached 100',
      'Gravity - Something is falling',
      'Messages - What now?',
    ]
  );
  assert.ok(notifs.notifications.every((n) => n.visible && n.progress > 0.5));

  const typing = getContactSequenceState(7.8);
  assert.equal(typing.phase, 'typing');
  assert.equal(typing.typedText, 'retry');
  assert.ok(typing.replyExpanded > 0.9);

  const send = getContactSequenceState(8.25);
  assert.equal(send.phase, 'send');
  assert.equal(send.returnPressed, true);
  assert.equal(send.sendActive, true);

  const endLoop = getContactSequenceState(CONTACT_SEQUENCE_DURATION);
  assert.equal(endLoop.t, 0);
  assert.equal(endLoop.sliderValue, 0);
});

test('getHowWeWorkState cycles across all 7 stages in 15 seconds', () => {
  const seen = new Set<number>();
  for (let i = 0; i < 150; i++) {
    const s = getHowWeWorkState((i / 150) * HOW_WE_WORK_DURATION);
    assert.ok(s.activeStageIndex >= 0 && s.activeStageIndex < HOW_WE_WORK_STAGE_COUNT);
    seen.add(s.activeStageIndex);
  }
  assert.equal(seen.size, HOW_WE_WORK_STAGE_COUNT);
});

test('getTeamShowcaseState handles empty and populated real team lists safely', () => {
  const empty = getTeamShowcaseState(5, 0);
  assert.equal(empty.activeIndex, 0);

  const seen = new Set<number>();
  for (let i = 0; i < 150; i++) {
    const s = getTeamShowcaseState((i / 150) * TEAM_SHOWCASE_DURATION, 5);
    seen.add(s.activeIndex);
  }
  assert.equal(seen.size, 5);
});

test('getReachTimelineState spans 5 chapters across 30 seconds seamlessly', () => {
  const t0 = getReachTimelineState(0);
  const t30 = getReachTimelineState(REACH_TIMELINE_DURATION);
  assert.equal(t0.orbitAngle, 0);
  assert.equal(t30.orbitAngle, 0);

  const chapters = new Set<number>();
  for (let i = 0; i < 60; i++) {
    chapters.add(getReachTimelineState((i / 60) * REACH_TIMELINE_DURATION).chapterIndex);
  }
  assert.equal(chapters.size, REACH_CHAPTER_COUNT);
});

test('getHowWeWorkScrollState covers all 6 scroll stages forward and backward cleanly', async () => {
  const { getHowWeWorkScrollState, HOW_WE_WORK_SCROLL_STAGE_COUNT } = await import('./motionTimeline.ts');
  const seen = new Set<number>();
  for (let i = 0; i <= 60; i++) {
    const s = getHowWeWorkScrollState(i / 60);
    assert.ok(s.stageIndex >= 0 && s.stageIndex < HOW_WE_WORK_SCROLL_STAGE_COUNT);
    seen.add(s.stageIndex);
  }
  assert.equal(seen.size, 6);
  assert.equal(getHowWeWorkScrollState(-0.5).progress, 0);
  assert.equal(getHowWeWorkScrollState(1.8).stageIndex, 5);
  assert.ok(getHowWeWorkScrollState(1.0).growWeight > 0.99);
});

