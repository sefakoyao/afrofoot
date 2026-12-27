/**
 * Training exercises for coaches: where players and ball stand at each step (the texts are in the i18n namespace "drills").
 * Our own exercises and drawings; nothing is copied from a coaching library. Grid 100 × 64, goals on the left (and right).
 * Our players start with "o", opponents with "x"; what follows is the number on the shirt. `ball` names who has the ball at
 * each step, or a point on the grid. Passes, runs and dribbles are worked out from that (movesTo), so arrows always match.
 */
export type Point = readonly [number, number];
export type DrillKind = 'warm' | 'drill' | 'game' | 'free' | 'cool';
export const THEMES = ['press', 'keep', 'score', 'free', 'counter', 'defend', 'corner', 'build'] as const;
export type Theme = (typeof THEMES)[number];
export type Need = 'goal' | 'goals' | 'bibs' | 'cones' | 'balls' | 'ball';
/** who has a ball, or where it lies, at each step */
export type Track = readonly (string | Point)[];
export interface Drill {
  id: string; kind: DrillKind; theme: Theme | null; view: 'half' | 'full' | 'box' | 'zones' | 'open' | 'plain';
  p: Readonly<Record<string, readonly Point[]>>; ball: Track | null; tips: number; needs: readonly Need[];
  /** who can be left out with fewer players, in this order (never someone with the ball) */ less?: readonly string[];
  /** fixed places for added players, where the general rule does not fit the exercise */ extra?: { o: readonly (readonly Point[])[]; x: readonly (readonly Point[])[] };
  /** more balls */ more?: readonly Track[]; cones?: readonly Point[];
  /** our team plays towards the right */ right?: true; /** the ball is thrown and headed, not on the ground */ air?: true;
  /** a fixed group (a against b, optionally with a goalkeeper) in one area, a game where everyone plays (m² per player), or everyone in one area */
  size: { a: number; b: number; gk?: true; l: number; w: number } | { m2: number } | { l: number; w: number } | null;
}
/** A player who stands still can be written once. */
const all = (n: number, p: Record<string, Point[]>) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.from({ length: n }, (_, i) => v[Math.min(i, v.length - 1)]!)]));
/** A player who keeps a ball the whole time. */
const own = (id: string, n = 4): Track => Array.from({ length: n }, () => id);

const SHOOT = all(4, {
  o1: [[91, 32]], o3: [[72, 18], [66, 16], [46, 16], [20, 18]], o6: [[64, 44], [60, 46], [60, 46], [52, 44]], o9: [[46, 30], [42, 32], [40, 32], [32, 36]],
  x1: [[9, 32], [8, 32], [8, 33], [7, 35]], x3: [[30, 24], [30, 26], [30, 28], [26, 26]], x6: [[38, 44], [46, 46], [50, 50], [44, 48]], x9: [[56, 24], [60, 34], [54, 32], [46, 28]],
});
const RING: Point[] = [[50, 12], [68, 22], [68, 42], [50, 52], [32, 42], [32, 22]];
const ring = (i: number): Point[] => [RING[i]!, RING[(i + 1) % 6]!, [50 + (RING[(i + 1) % 6]![0] - 50) * 0.6, 32 + (RING[(i + 1) % 6]![1] - 32) * 0.6]];

export const DRILLS: readonly Drill[] = [
  { id: 'warmup', kind: 'warm', theme: null, view: 'open', tips: 3, needs: ['cones', 'balls'], size: null, ball: null, p: all(4, {
    o1: [[14, 14], [80, 14], [26, 16], [14, 14]], o2: [[14, 32], [80, 32], [26, 46], [14, 32]], o3: [[14, 50], [80, 50], [50, 16], [14, 50]],
    o4: [[24, 14], [90, 14], [50, 46], [56, 14]], o5: [[24, 32], [90, 32], [74, 16], [56, 32]], o6: [[24, 50], [90, 50], [74, 46], [56, 50]] }) },
  { id: 'free_play', kind: 'free', theme: null, view: 'full', tips: 2, needs: ['goals', 'bibs', 'balls'], size: { m2: 110 }, ball: ['o1', 'o6', 'o9'], p: Object.fromEntries(Object.entries(SHOOT).map(([k, v]) => [k, v.slice(0, 3)])) },
  { id: 'cooldown', kind: 'cool', theme: null, view: 'open', tips: 2, needs: [], size: null, ball: null, p: Object.fromEntries(RING.map((_, i) => [`o${i + 1}`, ring(i)])) },

  { id: 'press_side', kind: 'drill', less: ['o11', 'x3'], theme: 'press', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 4, b: 4, gk: true, l: 40, w: 35 }, ball: ['x4', 'x2', 'o9', [2, 34]], p: all(4, {
    o9: [[52, 32], [48, 24], [30, 17], [22, 24]], o7: [[60, 14], [52, 12], [38, 8], [36, 12]], o10: [[62, 36], [56, 30], [43, 25], [36, 32]], o11: [[60, 52], [54, 46], [44, 40], [34, 46]],
    x4: [[22, 36], [22, 36], [21, 33], [18, 36]], x2: [[24, 10], [22, 9], [21, 10], [20, 10]], x3: [[24, 54], [24, 53], [24, 50], [22, 52]], x6: [[40, 36], [40, 34], [36, 31], [30, 38]], x1: [[7, 32], [7, 32], [7, 30], [7, 25]] }) },
  { id: 'press_box', kind: 'drill', less: ['o4', 'x6'], theme: 'press', view: 'box', tips: 3, needs: ['cones', 'bibs', 'balls'], size: { a: 4, b: 3, l: 20, w: 20 }, ball: ['o1', 'x5', 'x5', 'o3'], p: all(4, {
    o1: [[28, 14], [28, 15], [41, 24], [34, 18]], o2: [[70, 14], [70, 16], [59, 24], [68, 18]], o3: [[70, 50], [68, 48], [58, 41], [62, 46]], o4: [[28, 50], [30, 48], [41, 41], [32, 48]],
    x4: [[40, 26], [36, 31], [31, 33], [34, 33]], x5: [[52, 22], [50, 32], [50, 33], [50, 34]], x6: [[60, 38], [62, 34], [68, 33], [66, 32]] }) },
  { id: 'press_game', kind: 'game', theme: 'press', view: 'full', tips: 2, needs: ['goals', 'bibs', 'balls'], size: { m2: 100 }, ball: ['x1', 'x4', 'o7', [2, 30]], p: all(4, {
    o1: [[91, 32]], o6: [[60, 40], [54, 34], [48, 32], [42, 32]], o7: [[46, 16], [32, 12], [26, 14], [20, 21]], o9: [[36, 30], [32, 24], [18, 32], [15, 38]], o11: [[46, 52], [38, 42], [34, 44], [26, 46]],
    x1: [[9, 32], [8, 31], [8, 28], [7, 33]], x4: [[24, 18], [22, 16], [18, 20], [15, 29]], x5: [[24, 46], [24, 46], [22, 42], [20, 44]], x8: [[48, 36], [44, 27], [38, 24], [32, 26]], x9: [[64, 26], [62, 26], [58, 24], [54, 24]] }) },

  { id: 'keep_rondo', kind: 'drill', less: ['o5', 'x6'], extra: { o: [[[22, 41], [22, 41], [22, 41], [22, 41]], [[79, 41], [79, 41], [79, 41], [79, 41]]], x: [[[37, 28], [43, 25], [46, 25], [42, 27]], [[36, 41], [44, 46], [43, 45], [33, 40]]] }, theme: 'keep', view: 'box', tips: 3, needs: ['cones', 'bibs', 'balls'], size: { a: 5, b: 2, l: 12, w: 12 }, ball: ['o1', 'o2', 'o3', 'o4'], p: all(4, {
    o1: [[50, 10], [50, 10], [50, 10], [52, 12]], o2: [[75, 24], [75, 24], [75, 28], [75, 26]], o3: [[67, 53], [67, 53], [67, 53], [66, 52]], o4: [[33, 53], [33, 53], [33, 53], [34, 51]], o5: [[25, 24], [25, 24], [26, 22], [25, 26]],
    x4: [[50, 24], [60, 27], [62, 35], [56, 40]], x6: [[48, 38], [56, 38], [54, 36], [44, 38]] }) },
  { id: 'keep_switch', kind: 'drill', less: ['o5', 'o4', 'x6'], theme: 'keep', view: 'box', tips: 3, needs: ['cones', 'bibs', 'balls'], size: { a: 6, b: 3, l: 25, w: 20 }, ball: ['o1', 'o2', 'o3', 'o6'], p: all(4, {
    o1: [[26, 14], [26, 14], [26, 16], [28, 18]], o2: [[26, 50], [26, 50], [26, 50], [30, 48]], o3: [[43, 32], [43, 30], [44, 30], [46, 32]], o4: [[60, 26], [60, 24], [62, 20], [62, 22]], o5: [[74, 14], [74, 14], [74, 14], [74, 18]], o6: [[74, 50], [74, 50], [74, 50], [73, 48]],
    x4: [[35, 20], [34, 29], [37, 23], [44, 22]], x5: [[36, 41], [33, 42], [40, 44], [49, 45]], x6: [[50, 22], [48, 38], [52, 27], [61, 40]] }) },
  { id: 'keep_zones', kind: 'game', theme: 'keep', view: 'zones', tips: 2, needs: ['cones', 'bibs', 'balls'], size: { m2: 80 }, ball: ['o6', 'o3', 'o10', 'o8'], p: all(4, {
    o2: [[74, 16], [72, 16], [66, 17], [56, 17]], o3: [[74, 48], [74, 48], [70, 46], [60, 44]], o6: [[62, 32], [60, 32], [54, 33], [46, 34]], o8: [[44, 14], [42, 14], [32, 18], [12, 24]], o10: [[42, 47], [44, 50], [40, 50], [40, 50]],
    x2: [[54, 24], [58, 41], [48, 42], [47, 43]], x3: [[56, 42], [68, 38], [60, 40], [53, 44]], x6: [[38, 22], [40, 24], [34, 27], [24, 26]], x8: [[34, 40], [36, 42], [34, 37], [36, 38]], x9: [[66, 22], [66, 26], [62, 25], [54, 26]] }) },

  { id: 'score_wide', kind: 'drill', less: ['x3'], theme: 'score', view: 'half', tips: 3, needs: ['goal', 'cones', 'balls'], size: { a: 3, b: 2, gk: true, l: 30, w: 40 }, ball: ['o10', 'o7', 'o10', [2, 36]], p: all(4, {
    o10: [[62, 34], [56, 33], [34, 32], [24, 33]], o7: [[56, 56], [36, 57], [18, 56], [18, 56]], o9: [[46, 24], [36, 23], [22, 20], [11, 20]],
    x4: [[34, 26], [28, 26], [19, 27], [14, 26]], x3: [[34, 45], [30, 49], [20, 48], [17, 47]], x1: [[7, 32], [7, 33], [6, 35], [6, 31]] }) },
  { id: 'score_wall', kind: 'drill', less: ['x4'], theme: 'score', view: 'half', tips: 3, needs: ['goal', 'cones', 'balls'], size: { a: 2, b: 1, gk: true, l: 25, w: 25 }, ball: ['o10', 'o9', 'o10', [2, 27]], p: all(4, {
    o10: [[56, 42], [48, 44], [35, 42], [28, 41]], o9: [[32, 30], [37, 31], [36, 30], [26, 21]], x4: [[25, 30], [30, 30], [28, 32], [22, 30]], x1: [[7, 32], [7, 32], [6, 34], [6, 35]] }) },
  { id: 'score_game', kind: 'game', theme: 'score', view: 'full', tips: 2, needs: ['goals', 'bibs', 'balls'], size: { m2: 60 }, ball: ['o1', 'o6', 'o9', [2, 28]], p: SHOOT },

  { id: 'free_two', kind: 'drill', theme: 'free', view: 'half', tips: 3, needs: ['goal', 'cones', 'balls'], size: null, ball: [[34, 32], [34, 32], [34, 32], [2, 27]], p: all(4, {
    o10: [[41, 38], [29, 42], [24, 53], [20, 55]], o8: [[42, 26], [42, 26], [38, 28], [34, 28]], o9: [[22, 14], [22, 14], [21, 16], [12, 21]],
    x4: [[20, 31], [20, 31], [20, 35], [20, 35]], x5: [[20, 37.3], [20, 37.3], [20, 41.3], [20, 41.3]], x6: [[20, 43.6], [20, 43.6], [20, 47.6], [20, 47.6]], x1: [[7, 30], [7, 30], [6, 35], [6, 32]] }) },
  { id: 'free_wide', kind: 'drill', less: ['x4', 'x3', 'x2'], theme: 'free', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 4, b: 3, gk: true, l: 30, w: 50 }, ball: [[35, 8], [35, 8], 'o4', [2, 29]], p: all(4, {
    o7: [[41, 6], [41, 6], [38, 10], [38, 12]], o4: [[30, 26], [33, 24], [13, 23], [11, 25]], o5: [[30, 35], [34, 35], [15, 33], [13, 34]], o9: [[30, 44], [33, 46], [13, 43], [11, 42]],
    x2: [[23, 26], [23, 26], [20, 26], [18, 25]], x3: [[23, 35], [23, 35], [22, 35], [20, 35]], x4: [[23, 44], [23, 44], [20, 43], [18, 43]], x1: [[7, 32], [7, 32], [6, 31], [6, 33]] }) },
  { id: 'free_game', kind: 'game', theme: 'free', view: 'full', tips: 2, needs: ['goals', 'bibs', 'balls'], size: { m2: 90 }, ball: ['o8', [35, 31], [2, 27]], p: all(3, {
    o1: [[91, 32]], o3: [[70, 20], [62, 20], [56, 22]], o8: [[48, 32], [41, 36], [30, 47]], o10: [[56, 46], [41, 26], [38, 27]],
    x1: [[9, 32], [7, 30], [6, 33]], x3: [[34, 22], [22, 35], [22, 35]], x6: [[38, 44], [22, 41.3], [22, 41.3]], x9: [[62, 34], [52, 42], [46, 42]] }) },

  { id: 'counter_three', kind: 'drill', less: ['x5'], theme: 'counter', view: 'half', tips: 3, needs: ['goal', 'cones', 'balls'], size: { a: 3, b: 2, gk: true, l: 45, w: 40 }, ball: ['o6', 'o7', 'o7', 'o11', [2, 29]], p: all(5, {
    o6: [[84, 34], [68, 32], [50, 32], [36, 32], [28, 32]], o7: [[76, 12], [58, 12], [38, 16], [31, 16], [24, 18]], o11: [[76, 54], [58, 53], [34, 48], [19, 44], [15, 42]],
    x4: [[42, 24], [38, 21], [29, 20], [23, 22], [18, 24]], x5: [[42, 42], [36, 37], [28, 34], [17, 34], [15, 34]], x1: [[7, 32], [7, 32], [7, 31], [7, 38], [6, 41]] }) },
  { id: 'counter_out', kind: 'drill', less: ['o4', 'x5', 'x3'], right: true, theme: 'counter', view: 'box', tips: 3, needs: ['cones', 'bibs', 'balls'], size: { a: 4, b: 4, l: 25, w: 20 }, ball: ['x2', 'o6', 'o8', 'o9'], p: all(4, {
    o6: [[46, 24], [49, 15], [48, 18], [52, 22]], o8: [[56, 38], [57, 36], [59, 34], [64, 31]], o4: [[38, 40], [39, 38], [42, 36], [48, 34]], o9: [[91, 32]],
    x2: [[28, 13], [30, 14], [38, 19], [42, 22]], x3: [[71, 14], [68, 16], [60, 20], [62, 22]], x5: [[71, 51], [70, 50], [66, 46], [68, 42]], x6: [[28, 51], [30, 50], [40, 46], [48, 44]] }) },
  { id: 'counter_game', kind: 'game', theme: 'counter', view: 'full', tips: 2, needs: ['goals', 'bibs', 'balls'], size: { m2: 120 }, ball: ['x9', 'o4', 'o9', [2, 34]], p: all(4, {
    o1: [[91, 32]], o3: [[77, 22], [75, 20], [68, 20], [60, 22]], o4: [[76, 40], [68, 37], [62, 38], [54, 38]], o6: [[58, 46], [54, 48], [40, 48], [24, 47]], o9: [[46, 18], [44, 16], [34, 16], [20, 24]],
    x1: [[9, 32], [8, 32], [8, 29], [7, 25]], x3: [[34, 26], [32, 26], [28, 24], [21, 32]], x6: [[50, 34], [52, 34], [44, 34], [36, 36]], x8: [[60, 12], [62, 12], [54, 14], [46, 16]], x9: [[65, 30], [62, 28], [56, 28], [50, 27]] }) },

  { id: 'defend_line', kind: 'drill', less: ['o3', 'x11'], theme: 'defend', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 4, b: 4, gk: true, l: 30, w: 40 }, ball: ['x8', 'x7', 'x8', 'x10'], p: all(4, {
    o1: [[7, 32], [8, 29], [7, 32], [7, 34]], o2: [[30, 14], [38, 11], [31, 14], [28, 20]], o4: [[37, 25], [31, 21], [38, 25], [30, 30]], o5: [[30, 36], [29, 31], [31, 35], [39, 40]], o3: [[28, 48], [28, 41], [28, 45], [31, 50]],
    x7: [[48, 8], [47, 9], [48, 8], [48, 10]], x8: [[54, 24], [54, 23], [54, 24], [54, 25]], x10: [[54, 41], [54, 40], [54, 41], [53, 41]], x11: [[48, 56], [48, 55], [48, 56], [48, 55]] }) },
  { id: 'defend_cover', kind: 'drill', theme: 'defend', view: 'half', tips: 3, needs: ['goal', 'cones', 'balls'], size: { a: 2, b: 2, gk: true, l: 25, w: 20 }, ball: ['x9', 'x9', 'x10', 'o5'], p: all(4, {
    o1: [[7, 32], [8, 30], [8, 34], [8, 34]], o4: [[34, 24], [47, 23], [38, 32], [38, 32]], o5: [[34, 42], [37, 32], [47, 43], [51, 42]], x9: [[58, 22], [55, 22], [55, 23], [55, 24]], x10: [[58, 46], [56, 45], [56, 44], [61, 47]] }) },
  { id: 'defend_game', kind: 'game', theme: 'defend', view: 'full', tips: 2, needs: ['goals', 'bibs', 'balls'], size: { m2: 100 }, ball: ['x6', 'x7', 'x6'], p: all(3, {
    o1: [[91, 32], [91, 30], [91, 32]], o4: [[72, 25], [72, 19], [66, 25]], o5: [[72, 39], [72, 31], [66, 38]], o6: [[58, 24], [62, 14], [54, 24]], o9: [[56, 38], [56, 26], [50, 36]],
    x1: [[9, 32]], x3: [[28, 20], [32, 20], [26, 20]], x6: [[46, 32], [44, 32], [41, 32]], x7: [[52, 12], [53, 11], [50, 12]], x9: [[64, 48], [66, 45], [60, 46]] }) },

  { id: 'corner_near', kind: 'drill', less: ['x5', 'x6', 'x4'], theme: 'corner', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 5, b: 3, gk: true, l: 30, w: 50 }, ball: [[5, 3], [5, 3], 'o9', 'o5', [2, 35]], p: all(5, {
    o7: [[11, 6], [11, 6], [12, 7], [16, 9], [20, 10]], o9: [[26, 22], [20, 20], [14, 19], [13, 20], [15, 21]], o4: [[29, 32], [25, 31], [17, 30], [17, 29], [15, 29]], o5: [[27, 42], [23, 43], [16, 43], [13, 43], [11, 42]], o10: [[42, 32], [41, 32], [38, 32], [36, 32], [36, 32]],
    x4: [[15, 24], [14, 25], [20, 22], [20, 23], [21, 24]], x5: [[15, 33], [15, 33], [13, 35], [19, 36], [18, 36]], x6: [[15, 42], [14, 42], [9, 40], [20, 46], [18, 45]], x1: [[7, 32], [7, 31], [6, 28], [6, 32], [6, 32]] }) },
  { id: 'corner_short', kind: 'drill', less: ['x6', 'x5'], theme: 'corner', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 4, b: 3, gk: true, l: 30, w: 50 }, ball: [[5, 3], 'o8', 'o8', 'o4', [2, 37]], p: all(5, {
    o7: [[8, 9], [8, 9], [19, 6], [23, 8], [24, 10]], o8: [[24, 14], [24, 10], [31, 17], [30, 18], [28, 20]], o9: [[27, 28], [26, 28], [23, 29], [14, 24], [13, 25]], o4: [[28, 39], [27, 40], [22, 42], [12, 41], [10, 40]],
    x2: [[15, 14], [18, 19], [24, 18], [23, 17], [21, 20]], x5: [[15, 30], [15, 30], [15, 30], [23, 33], [21, 32]], x6: [[15, 39], [15, 39], [15, 38], [18, 38], [17, 38]], x1: [[7, 32], [6, 31], [6, 31], [6, 34], [6, 32]] }) },
  { id: 'corner_game', kind: 'game', theme: 'corner', view: 'full', tips: 2, needs: ['goals', 'bibs', 'balls'], size: { m2: 80 }, ball: ['o8', [5, 3], 'o9', [2, 35]], p: all(4, {
    o1: [[91, 32]], o3: [[66, 36], [60, 32], [56, 32], [54, 32]], o7: [[34, 11], [14, 5], [10, 7], [15, 9]], o8: [[41, 28], [27, 40], [20, 43], [14, 43]], o9: [[28, 38], [25, 28], [14, 30], [12, 31]],
    x1: [[9, 32], [8, 32], [7, 32], [7, 25]], x3: [[30, 22], [16, 24], [17, 23], [18, 24]], x6: [[36, 46], [16, 38], [18, 36], [19, 36]], x9: [[54, 24], [50, 30], [46, 30], [46, 30]] }) },

  { id: 'build_wide', kind: 'drill', less: ['o5', 'o2', 'x10', 'x7'], right: true, theme: 'build', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 5, b: 3, gk: true, l: 45, w: 50 }, ball: ['o1', 'o4', 'o3', 'o6'], p: all(4, {
    o1: [[8, 32], [9, 31], [10, 30], [12, 30]], o4: [[24, 18], [22, 18], [24, 18], [28, 19]], o5: [[24, 46], [26, 44], [28, 41], [33, 40]], o2: [[38, 57], [40, 56], [45, 55], [54, 54]], o3: [[38, 8], [41, 7], [42, 8], [47, 9]], o6: [[44, 32], [44, 30], [51, 30], [56, 29]],
    x9: [[38, 24], [33, 23], [32, 25], [37, 22]], x10: [[40, 42], [40, 38], [43, 38], [48, 36]], x7: [[58, 14], [53, 13], [51, 12], [55, 16]] }) },
  { id: 'build_third', kind: 'drill', less: ['x5'], right: true, theme: 'build', view: 'box', tips: 3, needs: ['cones', 'bibs', 'balls'], size: { a: 3, b: 2, l: 20, w: 15 }, ball: ['o4', 'o9', 'o8', 'o8'], p: all(4, {
    o4: [[27, 32], [27, 32], [30, 32], [36, 32]], o9: [[61, 32], [55, 32], [55, 31], [60, 24]], o8: [[38, 50], [46, 49], [58, 47], [74, 44]], x6: [[40, 23], [41, 25], [48, 25], [54, 33]], x5: [[69, 32], [62, 31], [64, 36], [68, 36]] }) },
  { id: 'build_game', kind: 'game', theme: 'build', view: 'full', tips: 2, needs: ['goals', 'bibs', 'balls'], size: { m2: 110 }, ball: ['o1', 'o5', 'o6', 'o9'], p: all(4, {
    o1: [[91, 32]], o4: [[76, 16], [76, 16], [72, 17], [66, 18]], o5: [[76, 48], [77, 50], [76, 50], [70, 48]], o6: [[62, 32], [62, 33], [60, 36], [54, 36]], o9: [[36, 30], [35, 34], [32, 38], [31, 38]],
    x1: [[9, 32]], x3: [[26, 26], [26, 30], [24, 34], [23, 36]], x6: [[52, 42], [54, 40], [50, 29], [44, 32]], x7: [[46, 16], [48, 18], [50, 20], [48, 20]], x9: [[68, 23], [72, 38], [72, 40], [66, 38]] }) },

  // Warm-ups with the ball, one for each theme. Any of them can be chosen for any training.
  { id: 'warm_tag', kind: 'warm', theme: 'press', view: 'box', tips: 2, needs: ['cones', 'bibs', 'balls'], size: { l: 20, w: 20 }, ball: own('o2'), more: [own('o3'), own('o7'), ['o8', 'o8', 'x4', 'x4']], p: all(4, {
    o2: [[32, 16], [28, 26], [34, 38], [28, 48]], o3: [[66, 14], [54, 14], [44, 18], [36, 24]], o7: [[36, 50], [46, 48], [52, 36], [44, 34]], o8: [[70, 46], [66, 36], [70, 28], [62, 14]],
    x4: [[56, 34], [58, 38], [62, 32], [70, 44]], x6: [[48, 26], [42, 24], [34, 28], [52, 48]] }) },
  { id: 'warm_square', kind: 'warm', theme: 'keep', view: 'plain', tips: 2, needs: ['cones', 'balls'], size: { l: 12, w: 12 }, cones: [[28, 14], [72, 14], [72, 50], [28, 50]], ball: ['o1', 'o2', 'o3', 'o4'], p: all(4, {
    o1: [[32, 10], [44, 9], [68, 10], [68, 10]], o2: [[76, 12], [76, 12], [80, 30], [76, 46]], o3: [[73, 54], [73, 54], [73, 54], [52, 57]], o4: [[27, 54], [27, 54], [27, 54], [27, 53]], o5: [[18, 12], [18, 12], [30, 10], [30, 10]] }) },
  { id: 'warm_finish', kind: 'warm', theme: 'score', view: 'half', tips: 2, needs: ['goal', 'cones', 'balls'], size: null, cones: [[60, 32]], ball: ['o10', 'o9', 'o10', [2, 35]], p: all(4, {
    o10: [[56, 34], [52, 38], [36, 40], [32, 40]], o9: [[36, 22], [38, 24], [38, 24], [50, 18]], o7: [[68, 34], [68, 34], [62, 34], [56, 34]], o8: [[78, 34], [78, 34], [74, 34], [68, 34]] }) },
  { id: 'warm_strike', kind: 'warm', theme: 'free', view: 'plain', tips: 2, needs: ['cones', 'balls'], size: { l: 30, w: 20 }, cones: [[50, 18], [50, 46]], ball: ['o1', 'o2', 'o2', 'o1'], more: [['o3', 'o4', 'o4', 'o3']], p: all(4, {
    o1: [[38, 16], [38, 16], [18, 16], [18, 16]], o2: [[64, 16], [64, 16], [84, 18], [82, 18]], o3: [[38, 44], [38, 44], [18, 44], [18, 44]], o4: [[64, 44], [64, 44], [84, 46], [82, 46]] }) },
  { id: 'warm_gates', kind: 'warm', theme: 'counter', view: 'plain', tips: 2, needs: ['cones', 'balls'], size: { l: 25, w: 25 }, cones: [[28, 12], [28, 22], [54, 26], [54, 36], [78, 12], [78, 22], [32, 44], [32, 54], [72, 44], [72, 54]],
    ball: own('o6'), more: [own('o7'), own('o9'), own('o11')], p: all(4, {
    o6: [[40, 16], [18, 16], [18, 34], [16, 48]], o7: [[66, 30], [44, 30], [44, 48], [22, 48]], o9: [[90, 16], [66, 16], [64, 32], [44, 31]], o11: [[86, 48], [62, 48], [58, 54], [84, 50]] }) },
  { id: 'warm_mirror', kind: 'warm', theme: 'defend', view: 'plain', tips: 2, needs: ['cones'], size: { l: 8, w: 5 }, cones: [[5, 32], [35, 32], [65, 32], [95, 32]], ball: null, p: all(4, {
    o2: [[20, 42], [11, 42], [29, 42], [20, 56]], o4: [[50, 42], [41, 42], [59, 42], [50, 56]], o5: [[80, 42], [71, 42], [89, 42], [80, 56]],
    x7: [[20, 22], [11, 22], [29, 22], [20, 38]], x9: [[50, 22], [41, 22], [59, 22], [50, 38]], x11: [[80, 22], [71, 22], [89, 22], [80, 38]] }) },
  { id: 'warm_jump', kind: 'warm', theme: 'corner', view: 'plain', tips: 2, needs: ['balls'], size: null, air: true, ball: ['o7', 'o9', 'o7', 'o9'], more: [['o8', 'o5', 'o8', 'o5'], ['o10', 'o4', 'o10', 'o4']], p: all(4, {
    o7: [[70, 14], [60, 14], [60, 14], [60, 14]], o9: [[26, 14], [36, 14]], o8: [[70, 32], [60, 32], [60, 32], [60, 32]], o5: [[26, 32], [36, 32]], o10: [[70, 50], [60, 50], [60, 50], [60, 50]], o4: [[26, 50], [36, 50]] }) },
  { id: 'warm_turn', kind: 'warm', theme: 'build', view: 'plain', tips: 2, needs: ['cones', 'balls'], size: { l: 20, w: 8 }, cones: [[14, 18], [86, 18], [14, 46], [86, 46]], ball: ['o4', 'o6', 'o9', 'o6'], more: [['o5', 'o8', 'o10', 'o8']], p: all(4, {
    o4: [[84, 16]], o6: [[52, 16], [62, 16], [54, 18], [42, 16]], o9: [[16, 16]], o5: [[84, 44]], o8: [[52, 44], [62, 44], [54, 46], [42, 44]], o10: [[16, 44]] }) },

  // One more exercise and one more warm-up for each theme (0144). The suggested training still starts from the first ones.
  { id: 'press_back', kind: 'drill', less: ['x6'], theme: 'press', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 3, b: 3, gk: true, l: 35, w: 40 }, ball: ['x2', 'x1', 'o11', [2, 35]], p: all(4, {
    o9: [[45, 32], [31, 28], [18, 22], [18, 23]], o7: [[42, 13], [40, 12], [39, 12], [32, 17]], o11: [[46, 51], [42, 50], [33, 46], [26, 40]],
    x2: [[30, 10], [28, 8], [27, 8], [22, 7]], x3: [[28, 53], [27, 54], [22, 54], [24, 54]], x6: [[58, 38], [53, 36], [47, 33], [40, 32]], x1: [[7, 32], [8, 32], [8, 34], [7, 31]] }) },
  { id: 'keep_middle', kind: 'drill', less: ['o5', 'x5'], theme: 'keep', view: 'box', tips: 3, needs: ['cones', 'bibs', 'balls'], size: { a: 5, b: 3, l: 20, w: 20 }, ball: ['o2', 'o3', 'o10', 'o4'], p: all(4, {
    o2: [[26, 32], [26, 32], [27, 30], [27, 34]], o3: [[50, 11]], o5: [[75, 34], [75, 34], [75, 34], [74, 38]], o4: [[50, 54], [50, 54], [50, 54], [49, 54]], o10: [[64, 44], [62, 38], [57, 32], [58, 32]],
    x4: [[36, 26], [39, 21], [41, 21], [45, 26]], x5: [[57, 24], [64, 18], [66, 20], [69, 24]], x6: [[48, 38], [46, 35], [44, 36], [39, 44]] }) },
  { id: 'score_behind', kind: 'drill', less: ['x4'], theme: 'score', view: 'half', tips: 3, needs: ['goal', 'cones', 'balls'], size: { a: 2, b: 2, gk: true, l: 35, w: 25 }, ball: ['o10', 'o10', 'o9', [2, 28]], p: all(4, {
    o10: [[64, 34], [54, 33], [51, 33], [42, 33]], o9: [[46, 43], [38, 51], [20, 36], [18, 33]], x4: [[34, 24], [35, 24], [31, 23], [25, 21]], x5: [[34, 40], [36, 38], [31, 46], [27, 45]], x1: [[7, 32], [7, 32], [9, 34], [8, 40]] }) },
  { id: 'free_quick', kind: 'drill', less: ['x4', 'x5'], theme: 'free', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 3, b: 3, gk: true, l: 30, w: 50 }, ball: [[38, 18], 'o7', 'o7', 'o9', [2, 35]], p: all(5, {
    o8: [[44, 22], [44, 22], [41, 22], [38, 26], [36, 28]], o7: [[44, 7], [34, 6], [18, 6], [17, 7], [19, 8]], o9: [[41, 42], [37, 40], [27, 38], [13, 31], [14, 33]],
    x2: [[30, 18], [28, 18], [27, 14], [27, 15], [28, 17]], x4: [[25, 32], [24, 32], [22, 26], [22, 25], [23, 27]], x5: [[27, 48], [26, 48], [19, 48], [23, 42], [23, 43]], x1: [[7, 32], [7, 31], [7, 27], [6, 27], [6, 28]] }) },
  { id: 'counter_keeper', kind: 'drill', less: ['x9'], theme: 'counter', view: 'full', tips: 3, needs: ['goals', 'bibs', 'balls'], size: { a: 4, b: 3, gk: true, l: 60, w: 40 }, ball: ['o1', 'o7', 'o7', 'o9', [2, 29]], p: all(5, {
    o1: [[91, 32], [89, 31], [87, 32], [87, 32], [87, 32]], o7: [[72, 12], [62, 10], [38, 11], [36, 12], [34, 14]], o9: [[58, 36], [50, 34], [31, 34], [20, 31], [16, 31]], o11: [[74, 53], [64, 52], [42, 53], [31, 50], [28, 49]],
    x3: [[44, 20], [42, 19], [28, 18], [27, 21], [26, 23]], x4: [[42, 42], [40, 42], [26, 47], [19, 44], [18, 44]], x9: [[80, 26], [76, 28], [62, 30], [52, 30], [46, 30]], x1: [[9, 32], [9, 32], [8, 30], [7, 32], [6, 37]] }) },
  { id: 'defend_slow', kind: 'drill', less: ['x11'], theme: 'defend', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 3, b: 3, gk: true, l: 40, w: 40 }, ball: ['x9', 'x9', 'x7', 'o6'], p: all(4, {
    o1: [[7, 32], [8, 32], [8, 30], [8, 28]], o4: [[36, 26], [29, 26], [26, 17], [24, 14]], o5: [[36, 41], [29, 38], [26, 33], [27, 33]], o6: [[72, 38], [57, 34], [46, 23], [38, 17]],
    x9: [[58, 32], [46, 31], [41, 36], [38, 36]], x7: [[54, 11], [42, 10], [35, 10], [31, 9]], x11: [[54, 53], [43, 53], [35, 50], [32, 49]] }) },
  { id: 'corner_against', kind: 'drill', less: ['x5', 'x9'], theme: 'corner', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 5, b: 4, gk: true, l: 30, w: 50 }, ball: [[5, 3], [5, 3], 'o4', 'o7'], p: all(4, {
    o1: [[6, 32], [6, 31], [6, 30], [8, 31]], o6: [[15, 18], [15, 18], [15, 16], [25, 13]], o4: [[15, 30], [14, 30], [16, 27], [25, 27]], o5: [[14, 43], [13, 42], [13, 41], [24, 41]], o3: [[27, 39], [23, 42], [23, 42], [34, 48]], o7: [[41, 18], [40, 18], [40, 17], [45, 15]],
    x7: [[10, 7], [10, 7], [11, 7], [13, 7]], x9: [[28, 23], [23, 21], [25, 21], [35, 22]], x4: [[38, 36], [31, 32], [31, 31], [37, 35]], x5: [[27, 53], [18, 55], [18, 54], [24, 55]] }) },
  { id: 'build_over', kind: 'drill', less: ['o5', 'x5'], right: true, theme: 'build', view: 'half', tips: 3, needs: ['goal', 'bibs', 'balls'], size: { a: 5, b: 3, gk: true, l: 60, w: 40 }, ball: ['o4', 'o1', 'o9', 'o8'], p: all(4, {
    o1: [[8, 32], [9, 32], [10, 32], [13, 32]], o4: [[24, 16], [22, 15], [28, 11], [36, 13]], o5: [[24, 49], [24, 49], [29, 52], [37, 51]], o6: [[50, 45], [46, 46], [46, 47], [56, 47]], o9: [[70, 30], [66, 30], [60, 31], [62, 31]], o8: [[60, 55], [62, 53], [67, 48], [76, 43]],
    x9: [[39, 19], [32, 17], [20, 22], [27, 25]], x10: [[39, 34], [27, 32], [18, 42], [26, 39]], x5: [[80, 30], [77, 30], [70, 29], [73, 30]] }) },

  { id: 'warm_signal', kind: 'warm', theme: 'press', view: 'plain', tips: 2, needs: ['balls'], size: { l: 30, w: 20 }, ball: [[28, 34], [28, 34], [28, 34], [28, 34]], more: [[[72, 34], [72, 34], [72, 34], [72, 34]]], p: all(4, {
    o2: [[12, 14], [10, 44], [21, 35], [12, 14]], o3: [[42, 16], [24, 12], [29, 25], [42, 16]], o4: [[26, 54], [46, 42], [36, 37], [26, 54]],
    o7: [[58, 18], [60, 53], [65, 38], [58, 18]], o8: [[88, 16], [68, 12], [71, 25], [88, 16]], o9: [[74, 54], [92, 42], [80, 34], [74, 54]] }) },
  { id: 'warm_hands', kind: 'warm', theme: 'keep', view: 'box', tips: 2, needs: ['cones', 'bibs', 'balls'], size: { l: 20, w: 20 }, air: true, ball: ['o2', 'o3', 'o6', 'o7'], p: all(4, {
    o2: [[32, 16], [32, 16], [38, 22], [46, 18]], o3: [[64, 18], [62, 24], [62, 24], [70, 20]], o6: [[34, 48], [44, 50], [55, 50], [55, 50]], o7: [[70, 46], [73, 42], [73, 38], [70, 34]],
    x4: [[48, 22], [52, 18], [52, 32], [54, 30]], x5: [[54, 38], [60, 34], [64, 44], [66, 44]], x8: [[42, 34], [40, 36], [44, 42], [44, 40]] }) },
  { id: 'warm_weave', kind: 'warm', theme: 'score', view: 'half', tips: 2, needs: ['goal', 'cones', 'balls'], size: null, cones: [[53, 32], [38, 25]], ball: ['o9', 'o9', 'o9', [2, 29]], p: all(4, {
    o9: [[64, 34], [48, 22], [34, 37], [30, 37]], o10: [[74, 34], [74, 34], [66, 34], [64, 34]], o7: [[84, 34], [84, 34], [76, 34], [74, 34]], x1: [[7, 32], [7, 32], [7, 33], [7, 30]] }) },
  { id: 'warm_bowl', kind: 'warm', theme: 'free', view: 'plain', tips: 2, needs: ['cones', 'balls'], size: { l: 15, w: 10 }, cones: [[50, 14], [50, 20], [50, 42], [50, 48]], ball: ['o8', 'o7', 'o7', 'o8'], more: [['o10', 'o4', 'o4', 'o10']], p: all(4, {
    o8: [[26, 16], [26, 16], [26, 16], [14, 16]], o7: [[74, 16], [74, 16], [74, 16], [86, 16]], o10: [[26, 44], [26, 44], [26, 44], [14, 44]], o4: [[74, 44], [74, 44], [74, 44], [86, 44]] }) },
  { id: 'warm_race', kind: 'warm', theme: 'counter', view: 'plain', tips: 2, needs: ['cones', 'balls'], size: { l: 20, w: 10 }, cones: [[22, 18], [22, 48], [72, 22], [72, 52]], ball: ['o7', 'o7', 'o7', 'o9'], more: [['o11', 'o11', 'o11', 'o10']], p: all(4, {
    o7: [[76, 14], [26, 11], [16, 22], [40, 25]], o9: [[88, 14], [78, 14], [77, 14], [77, 14]], o11: [[76, 44], [26, 41], [16, 52], [40, 55]], o10: [[88, 44], [78, 44], [77, 44], [77, 44]] }) },
  { id: 'warm_tails', kind: 'warm', theme: 'defend', view: 'box', tips: 2, needs: ['cones', 'bibs'], size: { l: 20, w: 20 }, ball: null, p: all(4, {
    o2: [[32, 16], [42, 28], [30, 36], [36, 50]], o4: [[64, 16], [54, 18], [60, 30], [71, 22]], o5: [[50, 50], [54, 42], [46, 46], [48, 32]],
    x7: [[42, 32], [30, 20], [40, 26], [27, 38]], x9: [[70, 38], [67, 28], [71, 40], [60, 18]], x11: [[31, 46], [42, 50], [58, 54], [60, 46]] }) },
  { id: 'warm_circle', kind: 'warm', theme: 'corner', view: 'plain', tips: 2, needs: ['balls'], size: { l: 8, w: 8 }, air: true, ball: ['o4', 'o9', 'o5', 'o10'], p: all(4, {
    o4: [[36, 14], [36, 14], [33, 13]], o9: [[66, 16], [66, 16], [66, 16], [69, 15]], o5: [[72, 40], [72, 40], [70, 40], [70, 40]], o10: [[48, 52], [48, 52], [48, 52], [46, 50]], o3: [[26, 36], [26, 36], [28, 36], [26, 36]] }) },
  { id: 'warm_line', kind: 'warm', right: true, theme: 'build', view: 'plain', tips: 2, needs: ['balls'], size: { l: 20, w: 40 }, ball: ['o3', 'o4', 'o6', 'o5', 'o2'], p: all(5, {
    o3: [[46, 9], [44, 9], [46, 9], [50, 9], [50, 10]], o4: [[34, 24], [27, 22], [30, 22], [34, 22], [30, 23]], o5: [[34, 42], [32, 42], [30, 43], [26, 42], [30, 42]], o2: [[46, 56], [46, 56], [48, 56], [46, 56], [52, 55]], o6: [[66, 33], [62, 32], [56, 31], [60, 32], [64, 36]] }) },
];
export const drillById = (id: string): Drill | undefined => DRILLS.find((d) => d.id === id);
export const stepsOf = (d: Drill): number => Object.values(d.p)[0]!.length;

/** Where the ball is at a step: a little in front of the player who has it. */
export const tracksOf = (d: Drill): readonly Track[] => [...(d.ball ? [d.ball] : []), ...(d.more ?? [])];
export function ballAt(d: Drill, step: number, track: Track | null = d.ball): Point | null {
  const b = track?.[step];
  if (!b) return null;
  if (typeof b !== 'string') return b;
  const [x, y] = d.p[b]![step]!;
  const right = b.startsWith('x') !== !!d.right, off = 2.9;
  return [x + (right ? off : -off), y + 2.2];
}
export interface Move { kind: 'run' | 'dribble' | 'pass'; from: Point; to: Point }
/** Every movement of our team and the ball that leads to `step` (none for the first step). */
export function movesTo(d: Drill, step: number): Move[] {
  if (step < 1) return [];
  const out: Move[] = [], tracks = tracksOf(d);
  const kept = new Set(tracks.filter((t) => typeof t[step] === 'string' && t[step - 1] === t[step]).map((t) => t[step] as string));
  for (const [id, pos] of Object.entries(d.p)) {
    const from = pos[step - 1]!, to = pos[step]!;
    if ((id.startsWith('o') || kept.has(id)) && Math.hypot(to[0] - from[0], to[1] - from[1]) >= 5) out.push({ kind: kept.has(id) ? 'dribble' : 'run', from, to });
  }
  for (const t of tracks) {
    const a = ballAt(d, step - 1, t), b = ballAt(d, step, t);
    if (!(typeof t[step] === 'string' && t[step - 1] === t[step]) && a && b && Math.hypot(b[0] - a[0], b[1] - a[1]) >= 3) out.push({ kind: 'pass', from: a, to: b });
  }
  return out;
}

export interface Sizing { ok: boolean; min: number; groups: number; a: number; b: number; gk: boolean; rest: number; l: number; w: number }
/** How `n` players share an exercise: number of groups, who waits, and the area in metres. */
export function sizing(d: Drill, n: number): Sizing | null {
  const s = d.size;
  if (!s || !('m2' in s || 'a' in s)) return null;
  if ('m2' in s) {
    const w = Math.max(15, Math.round(Math.sqrt((n * s.m2) / 1.4) / 5) * 5);
    return { ok: n >= 6, min: 6, groups: 1, a: Math.ceil(n / 2), b: Math.floor(n / 2), gk: false, rest: 0, l: Math.max(w, Math.round((n * s.m2) / w / 5) * 5), w };
  }
  const one = s.a + s.b + (s.gk ? 1 : 0), groups = Math.floor(n / one);
  return { ok: groups > 0, min: one, groups, a: s.a, b: s.b, gk: !!s.gk, rest: groups ? n - groups * one : 0, l: s.l, w: s.w };
}

/** How many players a side in one group (goalkeeper not counted), when the coach has changed it. */
export interface Sides { a: number; b: number }
const EXTRA = 2;
const fixedSize = (d: Drill) => (d.size && 'a' in d.size && d.kind === 'drill' ? d.size : null);
/** What a coach can choose for an exercise; null where the number is not fixed (games, warm-ups) or cannot change. */
export function sideLimits(d: Drill): { a: [number, number]; b: [number, number] } | null {
  const s = fixedSize(d);
  if (!s) return null;
  const out = (k: string) => d.less?.filter((x) => x.startsWith(k)).length ?? 0;
  return { a: [s.a - out('o'), s.a + EXTRA], b: [s.b - out('x'), s.b + EXTRA] };
}
const inside = (v: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, v));
/** The exercise with the chosen number of players: some left out, or more added where there is room. */
export function withSides(d: Drill, v?: Partial<Sides>): Drill {
  const s = fixedSize(d), lim = sideLimits(d);
  if (!s || !lim || (v?.a === undefined && v?.b === undefined)) return d;
  const a = inside(v.a ?? s.a, lim.a), b = inside(v.b ?? s.b, lim.b);
  if (a === s.a && b === s.b) return d;
  const p: Record<string, readonly Point[]> = { ...d.p };
  for (const [k, n] of [['o', s.a - a], ['x', s.b - b]] as const) for (const id of (d.less ?? []).filter((x) => x.startsWith(k)).slice(0, Math.max(0, n))) delete p[id];
  for (const [k, n] of [['o', a - s.a], ['x', b - s.b]] as const) for (let i = 0; i < n; i++) {
    const num = [8, 6, 11, 10, 2, 3, 5, 9, 7, 4].find((x) => !p[k + x])!;
    p[k + num] = d.extra?.[k][i] ?? place(d, p, k);
  }
  // a marked area grows and shrinks with the players; a pitch with a goal stays as it is
  const f = s.gk ? 1 : Math.sqrt((a + b) / (s.a + s.b)), m = (x: number) => Math.round(x * f);
  return { ...d, p, size: { ...s, a, b, l: m(s.l), w: m(s.w) } };
}
/** A place for one more player: where there is most room through the whole exercise, moving along with the team, clear of the ball. */
function place(d: Drill, p: Record<string, readonly Point[]>, side: 'o' | 'x'): Point[] {
  const n = stepsOf(d), box = d.view === 'box', all = Object.entries(p);
  const mates = all.filter(([id]) => id.startsWith(side) && id.slice(1) !== '1').map(([, t]) => t), mean = (s: number): Point => [mates.reduce((q, t) => q + t[s]![0], 0) / mates.length, mates.reduce((q, t) => q + t[s]![1], 0) / mates.length];
  const c = Array.from({ length: n }, (_, s) => mean(s)), balls = Array.from({ length: n }, (_, s) => ballAt(d, s));
  const foes = all.filter(([id]) => !id.startsWith(side) && id.slice(1) !== '1').map(([, t]) => t);
  let best: Point[] = [], top = -Infinity;
  for (let x = box ? 24 : 16; x <= (box ? 76 : 88); x += 4) for (let y = box ? 11 : 9; y <= (box ? 55 : 58); y += 3) {
    const t = c.map((q): Point => [inside(x + (q[0] - c[0]![0]) * 0.7, box ? [24, 76] : [14, 88]), inside(y + (q[1] - c[0]![1]) * 0.5, box ? [11, 55] : [9, 58])]);
    let room = 99, cost = 0;
    for (let s = 0; s < n; s++) {
      const [u, w] = t[s]!;
      // players are taller than wide, so they need more room above and below each other
      for (const [, o] of all) room = Math.min(room, Math.hypot(o[s]![0] - u, (o[s]![1] - w) * 0.8));
      const from = balls[Math.max(0, s - 1)], to = balls[s];
      if (from && to) { const L = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, q = inside(((u - from[0]) * (to[0] - from[0]) + (w - from[1]) * (to[1] - from[1])) / L ** 2, [0, 1]); room = Math.min(room, Math.hypot(from[0] + (to[0] - from[0]) * q - u, from[1] + (to[1] - from[1]) * q - w) + 2); }
      cost += Math.hypot(u - c[s]![0], w - c[s]![1]) / n;
      // attacking the goal on the left: never behind the last defender, so never offside
      if (side === 'o' && d.view !== 'box' && !d.right && d.theme !== 'defend' && foes.length > 1) cost += Math.max(0, Math.min(...foes.map((o) => o[s]![0])) - u) * 2;
    }
    const score = Math.min(room, 13) * 3 - cost * 0.5;
    if (score > top) { top = score; best = t; }
  }
  return best;
}

export interface Part { id: string; min: number; /** players a side, only when changed */ a?: number; b?: number }
export const PLAYERS = { min: 6, max: 30 } as const;
export const MAX_PARTS = 8;
/** The suggested training for a theme: warm-up, exercise, game with the theme, free game, cool-down. Always adds up to `total`. */
export function suggest(theme: Theme, total: number, n = 14): Part[] {
  const t = Math.max(45, Math.min(180, Math.round(total / 5) * 5)), r5 = (x: number) => Math.round(x / 5) * 5;
  const of = (k: DrillKind) => DRILLS.filter((d) => d.theme === theme && d.kind === k);
  const warmUp = of('warm')[0]!.id;
  const drill = of('drill').find((d) => sizing(d, n)?.ok ?? true) ?? of('drill')[0]!;
  const warm = Math.max(10, r5(t * 0.17)), a = r5(t * 0.23), b = r5(t * 0.27);
  return [{ id: warmUp, min: warm }, { id: drill.id, min: a }, { id: of('game')[0]!.id, min: b }, { id: 'free_play', min: t - warm - a - b - 5 }, { id: 'cooldown', min: 5 }];
}
/** A saved plan read back safely: unknown exercises are left out. */
export function readParts(v: unknown): Part[] {
  return Array.isArray(v) ? v.filter((x): x is Part => !!x && typeof x.id === 'string' && !!drillById(x.id) && Number.isInteger(x.min)).map(({ id, min, a, b }) => ({ id, min, ...(Number.isInteger(a) && Number.isInteger(b) ? { a, b } : {}) })) : [];
}
