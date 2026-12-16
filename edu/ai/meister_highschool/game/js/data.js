// 스테이지 · 미션 목록

export const STAGES = [
  {
    n: 1, name: 'AI 판별', lesson: '1교시', img: 'stage1.webp',
    missions: ['1-1', '1-2', '1-3'],
    summary: ['AI를 썼다면 AI 생성물이라고 표시한다', '남의 얼굴과 목소리는 허락 없이 쓰지 않는다', 'AI가 만들어도 내보낸 사람이 책임진다'],
  },
  {
    n: 2, name: 'AI 똑똑하게 쓰기', lesson: '2교시', img: 'stage2.webp',
    missions: ['2-1', '2-2', '2-3'],
    summary: ['역할 · 상황 · 요청 · 포맷을 담아 묻고, 답은 공식 자료 · 사람 · 직접 측정으로 확인한다'],
  },
  {
    n: 3, name: 'AI 네 컷 진로 로드맵', lesson: '3교시', img: 'stage3.webp',
    missions: ['3-1', '3-2', '3-3'],
    summary: ['AI에게 내 방향을 먼저 알려 준다'],
  },
];

export const MISSIONS = {
  '1-1': { short: '단서 찾기', head: 'AI 그림 속 단서 세 곳 · 돋보기 확인', min: 3, desc: '돋보기로 그림을 훑고 단서 세 곳을 클릭한다' },
  '1-2': { short: '다음 말 맞히기', head: 'AI의 다음 말 · 확률로 고르는 한 칸', min: 3, desc: '빈칸 다섯 개, AI가 고를 말을 맞힌다' },
  '1-3': { short: '단톡방 시뮬레이션', head: '단톡방 합성 영상 · 확산의 갈림길', min: 3, desc: '가상 단톡방에서 받은 사람의 선택을 고른다' },
  '2-1': { short: '프롬프트 조립', head: '150만 원 게이밍 PC 견적 · 프롬프트 조립', min: 4, desc: '역할 · 상황 · 요청 · 포맷 카드를 네 칸에 넣는다' },
  '2-2': { short: '오류 사냥', head: 'AI 답 5줄 속 오류 3줄 · 확인법 연결', min: 4, desc: '틀린 줄을 찾고 확인할 방법을 잇는다' },
  '2-3': { short: 'AI 사용 OX', head: 'AI 사용 OX · 여섯 문장', min: 2, desc: '문장마다 O 또는 X를 고른다' },
  '3-1': { short: '내 기획 먼저', head: '좋아하는 것 세 가지 · 진로 추천 프롬프트', min: 4, desc: '좋아하는 것과 학과로 프롬프트를 완성한다' },
  '3-2': { short: '네 컷 콘티', head: '네 컷 진로 콘티 · 칸마다 한 줄', min: 5, desc: '지금부터 10년 후까지 컷 네 개를 채운다' },
  '3-3': { short: '1차 → 2차 고치기', head: '그림 프롬프트 수정 · 1차에서 2차로', min: 3, desc: '이상한 곳을 골라 프롬프트를 고친다' },
};

export const ORDER = STAGES.flatMap(s => s.missions);
export const stageOf = id => STAGES[Number(id[0]) - 1];
