'use client';

import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import styles from './index.module.scss';

const HIGHLIGHT_MOTION = {
  duration: 0.3,
  ease: [0.23, 1, 0.32, 1]
} as const;
const HIGHLIGHT_HORIZONTAL_PADDING = 8;

type Item = {
  label: ReactNode;
  href?: string;
  className?: string;
  buttonRef?: Ref<HTMLButtonElement>;
  expanded?: boolean;
  controls?: string;
};

export function GooeyNav({ items, value, onChange, className }: { items: Item[]; value: number; onChange: (index: number) => void; className?: string }) {
  const listRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const [hovered, setHovered] = useState<number | null>(null);
  const [highlight, setHighlight] = useState({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    opacity: 0
  });
  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    const list = listRef.current;
    const item = hovered === null ? null : itemRefs.current[hovered];
    if (!list || !item) {
      setHighlight(current => (current.opacity === 0 ? current : { ...current, opacity: 0 }));
      return;
    }

    const syncHighlight = () => {
      const listRect = list.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      setHighlight({
        x: itemRect.left - listRect.left - HIGHLIGHT_HORIZONTAL_PADDING,
        y: itemRect.top - listRect.top,
        width: itemRect.width + HIGHLIGHT_HORIZONTAL_PADDING * 2,
        height: itemRect.height,
        opacity: 1
      });
    };

    syncHighlight();
    const observer = new ResizeObserver(syncHighlight);
    observer.observe(list);
    observer.observe(item);
    return () => observer.disconnect();
  }, [hovered]);

  return (
    <nav
      className={className}
      aria-label="Primary navigation"
      data-slot="gooey-nav"
      onMouseLeave={() => setHovered(null)}
      onBlurCapture={event => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        setHovered(null);
      }}
    >
      <div className={styles.inner}>
        <motion.span
          className={styles.highlight}
          aria-hidden="true"
          initial={false}
          animate={highlight}
          transition={reduced ? { duration: 0 } : HIGHLIGHT_MOTION}
        />
        <ul className={styles.list} ref={listRef}>
          {items.map((item, index) => {
            const selected = index === value;
            const labelProps = {
              'data-active': selected,
              onClick: () => onChange(index),
              onFocus: () => setHovered(index)
            };

            return (
              <li
                className={styles.segment}
                data-active={selected}
                key={item.href ?? 'products'}
                ref={node => {
                  itemRefs.current[index] = node;
                }}
                onMouseEnter={() => setHovered(index)}
              >
                {item.href ? (
                  <a {...labelProps} className={styles.label} href={item.href} aria-current={selected ? 'location' : undefined}>
                    {item.label}
                  </a>
                ) : (
                  <button
                    {...labelProps}
                    className={`${styles.label}${item.className ? ' ' + item.className : ''}`}
                    type="button"
                    ref={item.buttonRef}
                    aria-expanded={item.expanded}
                    aria-controls={item.controls}
                  >
                    {item.label}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
