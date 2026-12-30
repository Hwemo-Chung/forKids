// 1학년은 한 번에 다루는 양을 줄입니다.
const FIRST = { terms: 3, read: 2, write: 2, dict: 2, quiz: 4, options: 3, dictLetters: 15 };
const OTHERS = { terms: 4, read: 3, write: 2, dict: 2, quiz: 5, options: 4, dictLetters: 30 };

// 지금 배우는 3학년까지는 복습, 그다음 학년은 예습입니다.
const SCHOOL_GRADE = 3;
export const roleOf = (grade) => (grade <= SCHOOL_GRADE ? '복습' : '예습');

export const shapeOf = (unitId) => (unitId.startsWith('g1-') ? FIRST : OTHERS);
