const SEMESTER_WEEKS = 16;
const semesterOf = (u) => Math.ceil(u.week / SEMESTER_WEEKS);
const distinct = (list) => [...new Set(list)].sort((a, b) => a - b);

function gradeBooks(grade, subjects, units) {
  const prefix = grade === 3 ? '' : `g${grade}-`;
  return [
    ...distinct(units.map(semesterOf)).flatMap((n) => subjects.map((s) => {
      const list = units.filter((u) => u.subject === s.id && semesterOf(u) === n);
      const period = n > 2 ? '보탬 단원' : `${n}학기`;
      return { file: n === 1 ? s.id : `${s.id}-${n}`, label: `${s.ko} ${period}`, title: `${grade}학년 ${s.ko}`, subtitle: `${period} ${list.length}주`, color: s.color, units: list };
    }).filter((b) => b.units.length)),
    ...distinct(units.map((u) => u.week)).map((week) => ({ file: `${prefix}week-${String(week).padStart(2, '0')}`, label: `${week}주 모든 과목`,
      title: `${grade}학년 ${week}주`, subtitle: '모든 과목', color: '#c2410c', units: units.filter((u) => u.week === week) })),
  ].map((b) => ({ ...b, grade }));
}

export function books(subjects, units) {
  return distinct(subjects.map((s) => s.grade)).flatMap((grade) => {
    const own = subjects.filter((s) => s.grade === grade);
    return gradeBooks(grade, own, units.filter((u) => own.some((s) => s.id === u.subject)));
  });
}
