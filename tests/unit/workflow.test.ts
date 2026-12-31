import { describe, it, expect } from 'vitest';
import { STATUS_LIST } from '../../src/data/meta';
import {
  STAGES,
  STATUS_TO_STAGE,
  TRANSITION_RULES,
  CLOSURE_TYPES,
  stageOf,
  legacyToLifecycle,
  LEGACY_STATUS_MAP,
  STATUS_ORDER,
  STATUS_VARIANT,
  STAGE_ROLE_MATRIX,
} from '../../src/data/workflow';

describe('lifecycle workflow model (guide ch.7)', () => {
  it('defines exactly 7 stages in order', () => {
    expect(STAGES).toHaveLength(7);
    expect(STAGES.map((s) => s.order)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(new Set(STAGES.map((s) => s.key)).size).toBe(7);
  });

  it('every stage has label, goal, owner and only valid statuses listed', () => {
    for (const s of STAGES) {
      expect(s.label.length).toBeGreaterThan(2);
      expect(s.goal.length).toBeGreaterThan(5);
      expect(s.owner.length).toBeGreaterThan(2);
      expect(Array.isArray(s.statuses)).toBe(true);
      for (const st of s.statuses) expect(STATUS_LIST).toContain(st);
    }
    const listed = new Set(STAGES.flatMap((s) => s.statuses));
    for (const st of STATUS_LIST) expect(listed.has(st)).toBe(true);
  });

  it('maps all 10 statuses to a stage, and all stage statuses agree with the map', () => {
    expect(STATUS_LIST).toHaveLength(10);
    for (const st of STATUS_LIST) expect(STAGES.some((s) => s.key === STATUS_TO_STAGE[st])).toBe(true);
    for (const s of STAGES) for (const st of s.statuses) expect(STATUS_TO_STAGE[st]).toBe(s.key);
  });

  it('stageOf prefers the persisted stage key, then the status map', () => {
    expect(stageOf('قيد التنفيذ', 'implementation')).toBe('implementation');
    expect(stageOf('قيد التنفيذ')).toBe('implementation');
    expect(stageOf(undefined, undefined)).toBe('register');
  });

  it('has an ordered transition rule for every status', () => {
    for (const st of STATUS_LIST) {
      const r = TRANSITION_RULES[st];
      expect(r).toBeTruthy();
      expect(r.label.length).toBeGreaterThan(2);
      expect(STATUS_ORDER[st]).toBeGreaterThanOrEqual(0);
      expect(['neutral', 'review', 'approve', 'risk', 'success', 'close']).toContain(r.kind);
      expect(STATUS_VARIANT[st]).toBeTruthy();
    }
  });

  it('requires a note for approval and closure', () => {
    expect(TRANSITION_RULES['معتمد'].noteRequired).toBe(true);
    expect(TRANSITION_RULES['مغلق / ملغى'].noteRequired).toBe(true);
    expect(TRANSITION_RULES['مسودة'].noteRequired).toBeFalsy();
    expect(TRANSITION_RULES['متعثر'].noteRequired).toBe(true);
  });

  it('maps legacy statuses per the approved migration decision', () => {
    expect(LEGACY_STATUS_MAP['دراسة مكتملة']).toBe('بانتظار الاعتماد');
    expect(LEGACY_STATUS_MAP['بحاجة لدراسة']).toBe('قيد المراجعة القطاعية');
    expect(LEGACY_STATUS_MAP['قيمة تقديرية']).toBe('قيد المراجعة التخطيطية');
    expect(LEGACY_STATUS_MAP['متعثر']).toBe('متعثر');
    expect(LEGACY_STATUS_MAP['قيد التنفيذ']).toBe('قيد التنفيذ');
    expect(LEGACY_STATUS_MAP['مكتمل']).toBe('مكتمل');
  });

  it('legacyToLifecycle passes valid lifecycle statuses through and defaults to draft', () => {
    expect(legacyToLifecycle('معتمد')).toBe('معتمد');
    expect(legacyToLifecycle('دراسة مكتملة')).toBe('بانتظار الاعتماد');
    expect(legacyToLifecycle('')).toBe('مسودة');
    expect(legacyToLifecycle(undefined)).toBe('مسودة');
  });

  it('closure types are closed and cancelled', () => {
    expect(Array.from(CLOSURE_TYPES)).toEqual(['مغلق', 'ملغى']);
  });

  it('stakeholder/stage matrix uses only guide verbs and covers the key cells', () => {
    expect(STAGE_ROLE_MATRIX.length).toBeGreaterThanOrEqual(8);
    for (const row of STAGE_ROLE_MATRIX) {
      for (const v of Object.values(row.modes)) {
        expect(['يقرر', 'يقود', 'يشارك', 'يراجع', 'يطلع', '—']).toContain(v);
      }
    }
    const planner = STAGE_ROLE_MATRIX.find((r) => r.roleKey === 'planning_officer');
    expect(planner).toBeTruthy();
    expect(planner!.modes.closure).toBe('يقود');
    const governor = STAGE_ROLE_MATRIX.find((r) => r.roleKey === 'governor');
    expect(governor).toBeTruthy();
    expect(governor!.modes.approval).toBe('يقرر');
  });
});
