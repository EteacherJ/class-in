/**
 * 🧩 위젯 공통 머리 (v1.1.66)
 *  아이콘 32px · 제목 · 한 줄 부제 · (배지) · 오른쪽 [주요 버튼] [⋯]
 *  모든 위젯이 같은 높이 · 같은 글자 크기 · 같은 강조 색(메인 위젯 테마)을 써요.
 */
import React from 'react';
import { WidgetMoreMenu, type WidgetMoreItem } from './WidgetMoreMenu';

export interface WidgetHeadProps {
  icon: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  /** 제목 옆 작은 상태 배지 (예: 'Live', '3건') */
  badge?: React.ReactNode;
  badgeTone?: 'accent' | 'ok' | 'warn' | 'muted';
  /** 오른쪽에 보이는 버튼 (주요 버튼 1개 + 필요하면 보조 1~2개) */
  actions?: React.ReactNode;
  more?: WidgetMoreItem[];
  className?: string;
  /** 제목 아래 구분선 없이 */
  plain?: boolean;
}

export const WidgetHead: React.FC<WidgetHeadProps> = ({ icon, title, sub, badge, badgeTone = 'accent', actions, more, className = '', plain }) => (
  <div className={`wg-head ${plain ? 'is-plain' : ''} ${className}`} data-wg-head>
    <div className="wg-ic" aria-hidden>
      {icon}
    </div>
    <div className="wg-titles">
      <div className="wg-title-row">
        <h3 className="wg-title">{title}</h3>
        {badge != null && badge !== false && <span className={`wg-badge is-${badgeTone}`}>{badge}</span>}
      </div>
      {sub != null && sub !== false && <span className="wg-sub">{sub}</span>}
    </div>
    {(actions || (more && more.length > 0)) && (
      <div className="wg-actions">
        {actions}
        {more && more.length > 0 && <WidgetMoreMenu items={more} />}
      </div>
    )}
  </div>
);

export default WidgetHead;
