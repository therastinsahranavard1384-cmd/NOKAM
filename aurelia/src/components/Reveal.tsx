import {useEffect, useRef, useState} from 'react';
import type {ReactNode} from 'react';

type RevealProps = {
  children: ReactNode;
  delay?: number;
  className?: string;
};

/** Fades content up once it enters the viewport. Purely presentational. */
export function Reveal({children, delay = 0, className = ''}: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      {threshold: 0.1, rootMargin: '0px 0px -60px 0px'},
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal${visible ? ' is-visible' : ''}${className ? ` ${className}` : ''}`}
      style={{transitionDelay: `${delay}ms`}}
    >
      {children}
    </div>
  );
}
