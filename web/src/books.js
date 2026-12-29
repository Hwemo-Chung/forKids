const SEMESTER_WEEKS = 16;
const semesterOf = (u) => Math.ceil(u.week / SEMESTER_WEEKS);
const distinct = (list) => [...new Set(list)].sort((a, b) => a - b);

export function books(subjects, units) {
  return [
    ...distinct(units.map(semesterOf)).flatMap((n) => subjects.map((s) => {
      const list = units.filter((u) => u.subject === s.id && semesterOf(u) === n);
      return { file: n === 1 ? s.id : `${s.id}-${n}`, label: `${s.ko} ${n}학기`, title: s.ko, subtitle: `${n}학기 ${list.length}주`, color: s.color, units: list };
    })),
    ...distinct(units.map((u) => u.week)).map((week) => ({ file: `week-${String(week).padStart(2, '0')}`, label: `${week}주 여섯 과목`,
      title: `${week}주`, subtitle: '여섯 과목', color: '#c2410c', units: units.filter((u) => u.week === week) })),
  ];
}
