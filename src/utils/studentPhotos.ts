/**
 * 📷 학생 사진 저장소 (v1.1.72)
 *  - 사진은 이 컴퓨터 안(브라우저 저장소)에만 저장해요. 인터넷으로 보내지 않아요.
 *  - 작은 정사각형(320×320 JPEG)으로 줄여 저장해서 용량이 작아요 (한 장 약 20KB)
 *  - 보조화면(따로 연 창)도 같은 저장소를 읽어서 바로 반영돼요
 *  - 위치(좌석·모둠 / 1인 1역 / 발표자 뽑기)마다 "사진 보이기"를 따로 켜고 꺼요
 */
import { useEffect, useState } from 'react';

const KEY = 'class_student_photos_v1';
const SHOW_KEY = 'class_student_photo_show_v1';
const EVT = 'class-student-photos';

export type PhotoMap = Record<string, { name: string; data: string; at: number }>;
export type PhotoPlace = 'seating' | 'roles' | 'picker';

const read = (): PhotoMap => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
};
let mem: PhotoMap = typeof window !== 'undefined' ? read() : {};

export const getPhotos = () => mem;
function save(next: PhotoMap) {
  mem = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (e) {
    throw new Error('저장 공간이 부족해요. 사진 몇 장을 지운 뒤 다시 해 주세요.');
  }
  window.dispatchEvent(new Event(EVT));
}
export function setStudentPhoto(student: { id: number | string; name: string }, data: string | null) {
  const next = { ...mem };
  if (data) next[String(student.id)] = { name: student.name, data, at: Date.now() };
  else delete next[String(student.id)];
  save(next);
}
export function clearAllPhotos() {
  save({});
}

/** 학생 사진 찾기: 번호(id)로 먼저, 명단을 새로 만들어 id가 바뀌었으면 이름으로 */
export function photoOf(map: PhotoMap, s?: { id?: number | string; name?: string } | null): string | null {
  if (!s) return null;
  const byId = s.id != null ? map[String(s.id)] : undefined;
  if (byId && (!s.name || byId.name === s.name)) return byId.data;
  if (s.name) {
    for (const k in map) if (map[k].name === s.name) return map[k].data;
  }
  return null;
}

// 위치별 보이기 설정
type ShowMap = Partial<Record<PhotoPlace, boolean>>;
let showMem: ShowMap = (() => {
  try {
    return JSON.parse(localStorage.getItem(SHOW_KEY) || '{}') || {};
  } catch {
    return {};
  }
})();
export function setPhotoShow(place: PhotoPlace, on: boolean) {
  showMem = { ...showMem, [place]: on };
  try {
    localStorage.setItem(SHOW_KEY, JSON.stringify(showMem));
  } catch {
    /* 무시 */
  }
  window.dispatchEvent(new Event(EVT));
}

export function useStudentPhotos(): PhotoMap {
  const [v, setV] = useState(mem);
  useEffect(() => {
    const re = () => setV(mem);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) {
        mem = read();
        re();
      }
    };
    window.addEventListener(EVT, re);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVT, re);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return v;
}

/** [사진 보이기] 켜짐 여부 — 사진이 한 장도 없으면 늘 꺼짐 */
export function usePhotoShow(place: PhotoPlace): [boolean, (on: boolean) => void, boolean] {
  const photos = useStudentPhotos();
  const [on, setOn] = useState(!!showMem[place]);
  useEffect(() => {
    const re = () => setOn(!!showMem[place]);
    const onStorage = (e: StorageEvent) => {
      if (e.key === SHOW_KEY) {
        try {
          showMem = JSON.parse(e.newValue || '{}') || {};
        } catch {
          showMem = {};
        }
        re();
      }
    };
    window.addEventListener(EVT, re);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVT, re);
      window.removeEventListener('storage', onStorage);
    };
  }, [place]);
  const has = Object.keys(photos).length > 0;
  return [on && has, (v: boolean) => setPhotoShow(place, v), has];
}

/** 고른 그림 파일 → 가운데를 정사각형으로 잘라 320×320 JPEG로 */
export function fileToSquarePhoto(file: File, size = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('그림 파일(JPG · PNG 등)만 넣을 수 있어요.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - s) / 2;
      // 얼굴이 보통 위쪽에 있어서 세로 사진은 조금 위쪽을 잘라요
      const sy = img.naturalHeight > img.naturalWidth ? Math.max(0, (img.naturalHeight - s) * 0.3) : (img.naturalHeight - s) / 2;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const x = c.getContext('2d');
      if (!x) return reject(new Error('사진을 처리하지 못했어요.'));
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, sx, sy, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이 그림 파일은 열 수 없어요.'));
    };
    img.src = url;
  });
}
