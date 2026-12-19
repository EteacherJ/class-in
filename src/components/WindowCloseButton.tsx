import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

/**
 * ✕ 창 종료 버튼 (메인 화면 맨 오른쪽 위, 다른 버튼과 떨어진 독립 버튼)
 *  - 올리면 빨간 바탕 + '창 종료' 말풍선
 *  - 누르면 확인 창 → [창 종료] 를 눌러야 닫혀요 (실수로 닫히지 않게)
 *  - 데스크톱 앱: 창만 닫아요 / 웹: 브라우저가 허락하면 탭을 닫고, 아니면 안내
 */
export const WindowCloseButton: React.FC<{ onToast?: (m: string) => void; floating?: boolean }> = ({ onToast, floating = true }) => {
  const [ask, setAsk] = useState(false);
  // 상단 헤더의 [창 종료] 버튼에서 확인 창을 열어요
  useEffect(() => {
    const open = () => setAsk(true);
    window.addEventListener('classin:request-window-close', open);
    return () => window.removeEventListener('classin:request-window-close', open);
  }, []);
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ask) return;
    okRef.current?.focus();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setAsk(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ask]);
  const doClose = async () => {
    setAsk(false);
    const api = (window as any).electronAPI;
    try {
      if (api?.win?.close) {
        await api.win.close();
        return;
      }
    } catch {
      /* 아래로 */
    }
    window.close();
    window.setTimeout(() => {
      if (!document.hidden) onToast?.('🌐 브라우저에서는 이 탭을 직접 닫아 주세요 (Ctrl+W · ⌘W)');
    }, 300);
  };
  return (
    <>
      {floating && (
      <button type="button" className="cl-winclose" data-win-close onClick={() => setAsk(true)} aria-label="창 종료" aria-haspopup="dialog">
        <X className="w-4 h-4" strokeWidth={2.4} />
        <span className="cl-winclose-tip" role="tooltip">창 종료</span>
      </button>
      )}
      {ask && (
        <div className="cl-winclose-back" onClick={() => setAsk(false)} data-teacher-only="true">
          <div className="cl-winclose-dlg" role="alertdialog" aria-modal="true" aria-labelledby="cl-winclose-t" onClick={(e) => e.stopPropagation()} data-win-close-dialog>
            <b id="cl-winclose-t">Class in 창을 닫을까요?</b>
            <p>저장된 자료는 그대로 남아 있어요. 다시 열면 이어서 쓸 수 있어요.</p>
            <div className="cl-winclose-act">
              <button type="button" onClick={() => setAsk(false)} data-win-close-cancel>
                취소
              </button>
              <button type="button" ref={okRef} className="is-danger" onClick={doClose} data-win-close-ok>
                창 종료
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
export default WindowCloseButton;
