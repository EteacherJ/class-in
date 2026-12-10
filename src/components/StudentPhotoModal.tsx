/**
 * 📷 학생 사진 등록 창 (v1.1.72)
 *  - 학생 칸을 누르거나 사진을 끌어다 놓으면 등록돼요 (가운데를 정사각형으로 잘라 저장)
 *  - [여러 장 한꺼번에]: 파일 이름에 학생 이름이나 번호가 있으면 알아서 짝지어요 (예: 03_김하늘.jpg)
 *  - 오른쪽에서 크게 미리 보고, 바꾸기 · 지우기
 *  - 사진은 이 컴퓨터에만 저장돼요
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Images, Trash2, X, Upload } from 'lucide-react';
import { fileToSquarePhoto, photoOf, setStudentPhoto, useStudentPhotos, usePhotoShow, type PhotoPlace } from '../utils/studentPhotos';

interface S {
  id: number;
  number: number;
  name: string;
}

const PLACES: { key: PhotoPlace; label: string }[] = [
  { key: 'seating', label: '좌석·모둠' },
  { key: 'roles', label: '1인 1역' },
  { key: 'picker', label: '발표자 뽑기' },
];

const PlaceToggle: React.FC<{ place: PhotoPlace; label: string }> = ({ place, label }) => {
  const [on, set, has] = usePhotoShow(place);
  return (
    <button type="button" className={`sp-toggle ${on ? 'is-on' : ''}`} onClick={() => set(!on)} disabled={!has} title={has ? `${label}에 사진 보이기` : '사진을 먼저 등록해 주세요'}>
      <span className="sp-toggle-dot" aria-hidden />
      {label}
    </button>
  );
};

export const StudentPhotoModal: React.FC<{ students: S[]; onClose: () => void; onToast?: (m: string) => void }> = ({ students, onClose, onToast }) => {
  const photos = useStudentPhotos();
  const list = useMemo(() => [...students].sort((a, b) => a.number - b.number), [students]);
  const [selId, setSelId] = useState<number | null>(list[0]?.id ?? null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const oneRef = useRef<HTMLInputElement | null>(null);
  const manyRef = useRef<HTMLInputElement | null>(null);
  const targetRef = useRef<number | null>(null);
  // 파일 고르기: 창(포털) 안에서는 React onChange가 안 오는 경우가 있어 직접 듣기
  const handlersRef = useRef<{ one: (f: File) => void; many: (fl: File[]) => void }>({ one: () => {}, many: () => {} });
  useEffect(() => {
    const a = oneRef.current;
    const b = manyRef.current;
    const onA = () => {
      const f = a?.files?.[0];
      if (f) handlersRef.current.one(f);
      if (a) a.value = '';
    };
    const onB = () => {
      const fl = b?.files ? Array.from(b.files) : [];
      if (fl.length) handlersRef.current.many(fl);
      if (b) b.value = '';
    };
    a?.addEventListener('change', onA);
    b?.addEventListener('change', onB);
    return () => {
      a?.removeEventListener('change', onA);
      b?.removeEventListener('change', onB);
    };
  }, []);
  const sel = list.find((s) => s.id === selId) || null;
  const count = list.filter((s) => photoOf(photos, s)).length;
  const toast = (m: string) => onToast && onToast(m);

  const putFile = async (s: S, f: File) => {
    try {
      setErr('');
      const data = await fileToSquarePhoto(f);
      setStudentPhoto(s, data);
      setSelId(s.id);
    } catch (e: any) {
      setErr(e?.message || '사진을 넣지 못했어요.');
    }
  };
  const pickFor = (s: S) => {
    targetRef.current = s.id;
    setSelId(s.id);
    oneRef.current?.click();
  };
  const onMany = async (files: File[]) => {
    if (!files.length) return;
    let ok = 0;
    const miss: string[] = [];
    for (const f of files) {
      const base = f.name.replace(/\.[^.]+$/, '');
      let s = list.find((x) => base.includes(x.name));
      if (!s) {
        const m = base.match(/\d+/);
        if (m) s = list.find((x) => x.number === Number(m[0]));
      }
      if (!s) {
        miss.push(f.name);
        continue;
      }
      try {
        setStudentPhoto(s, await fileToSquarePhoto(f));
        ok++;
      } catch {
        miss.push(f.name);
      }
    }
    setErr(miss.length ? `짝을 찾지 못한 파일 ${miss.length}개: ${miss.slice(0, 3).join(', ')}${miss.length > 3 ? ' …' : ''} (파일 이름에 학생 이름이나 번호를 넣어 주세요)` : '');
    if (ok) toast(`📷 사진 ${ok}장을 등록했어요.`);
  };

  handlersRef.current = {
    one: (f) => {
      const s = list.find((x) => x.id === targetRef.current);
      if (s) putFile(s, f);
    },
    many: (fl) => onMany(fl),
  };

  const body = (
    <div className="sp-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()} data-student-photo-modal>
      <div className="sp-modal" role="dialog" aria-label="학생 사진 등록">
        <div className="sp-head">
          <div className="sp-head-ic">
            <Camera className="w-5 h-5" />
          </div>
          <div className="sp-head-t">
            <h3>학생 사진 등록</h3>
            <p>
              {count} / {list.length}명 등록 · 사진은 이 컴퓨터에만 저장돼요
            </p>
          </div>
          <button type="button" className="sp-many" onClick={() => manyRef.current?.click()} title="파일 이름에 학생 이름이나 번호가 있으면 알아서 짝지어요 (예: 03_김하늘.jpg)">
            <Images className="w-4 h-4" />
            여러 장 한꺼번에
          </button>
          <button type="button" className="sp-x" onClick={onClose} aria-label="닫기">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="sp-body">
          <div className="sp-grid">
            {list.map((s) => {
              const ph = photoOf(photos, s);
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`sp-card ${selId === s.id ? 'is-sel' : ''} ${dragId === s.id ? 'is-drop' : ''}`}
                  onClick={() => (ph ? setSelId(s.id) : pickFor(s))}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragId(s.id);
                  }}
                  onDragLeave={() => setDragId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragId(null);
                    const f = e.dataTransfer.files?.[0];
                    if (f) putFile(s, f);
                  }}
                  title={ph ? `${s.name} 사진 크게 보기` : `${s.name} 사진 넣기 (눌러서 고르거나 끌어다 놓기)`}
                  data-sp-card={s.id}
                >
                  <span className="sp-thumb">{ph ? <img src={ph} alt="" /> : <Upload className="w-5 h-5" />}</span>
                  <span className="sp-name">
                    <b>{s.number}</b> {s.name}
                  </span>
                </button>
              );
            })}
            {list.length === 0 && <p className="sp-empty">2단계에서 학생 명단을 먼저 입력해 주세요.</p>}
          </div>

          <aside className="sp-side">
            <div className="sp-preview">
              {sel && photoOf(photos, sel) ? <img src={photoOf(photos, sel)!} alt={`${sel.name} 사진`} data-sp-preview /> : <span className="sp-preview-empty">미리 보기</span>}
            </div>
            {sel && (
              <>
                <div className="sp-sel-name">
                  {sel.number}번 {sel.name}
                </div>
                <div className="sp-sel-btns">
                  <button type="button" className="sp-btn is-primary" onClick={() => pickFor(sel)}>
                    <Upload className="w-4 h-4" />
                    {photoOf(photos, sel) ? '사진 바꾸기' : '사진 넣기'}
                  </button>
                  {photoOf(photos, sel) && (
                    <button type="button" className="sp-btn is-danger" onClick={() => setStudentPhoto(sel, null)}>
                      <Trash2 className="w-4 h-4" />
                      지우기
                    </button>
                  )}
                </div>
              </>
            )}
            <div className="sp-places">
              <div className="sp-places-t">사진 보이기</div>
              {PLACES.map((p) => (
                <PlaceToggle key={p.key} place={p.key} label={p.label} />
              ))}
              <p className="sp-places-note">판서모드는 아래 도구 막대의 [학생 사진]에서 골라 붙여요.</p>
            </div>
          </aside>
        </div>
        {err && <p className="sp-err">{err}</p>}

        <input
          ref={oneRef}
          type="file"
          accept="image/*"
          hidden
        />
        <input
          ref={manyRef}
          type="file"
          accept="image/*"
          multiple
          hidden
        />
      </div>
    </div>
  );
  return createPortal(body, document.body);
};

export default StudentPhotoModal;
