"use client";

import { useId, useState } from "react";
import { Plus, ArrowUpRight } from "lucide-react";
import { SUPPORT_EMAIL } from "@/constants/StringConstants";
import styles from "./FaqSection.module.css";

export default function FaqSection({ theme, items = [], title = "Frequently asked questions", subtitle = "Quick answers to the most common questions.", badge = "FAQ", compact = false, className = "", id }) {
  const groupId = useId();
  const [openQuestion, setOpenQuestion] = useState(items[0]?.question ?? null);
  const titleId = `${groupId}-title`;
  const midpoint = Math.ceil(items.length / 2);
  const columns = [items.slice(0, midpoint), items.slice(midpoint)].filter(column => column.length);
  return <section id={id} aria-labelledby={titleId} data-theme={theme} className={`${styles.section} ${compact ? styles.compact : ""} ${className}`}>
    <div className={styles.layout}>
      <div className={styles.heading}>
        <div>
          <p className={styles.label}>{badge}</p>
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        <a href={`mailto:${SUPPORT_EMAIL}`}>Have another question? <ArrowUpRight size={17} aria-hidden="true" /></a>
      </div>
      <div className={styles.columns}>
        {!items.length && <p className={styles.empty}>No FAQ items available yet.</p>}
        {columns.map((column, columnIndex) => <div className={styles.list} key={column[0].question}>
          {column.map((item, index) => {
            const isOpen = openQuestion === item.question;
            const answerId = `${groupId}-answer-${columnIndex}-${index}`;
            return <div className={styles.item} key={item.question}>
              <button type="button" aria-expanded={isOpen} aria-controls={answerId}
                onClick={() => setOpenQuestion(isOpen ? null : item.question)}>
                {item.question}<Plus size={19} aria-hidden="true" />
              </button>
              <div id={answerId} className={styles.answer} hidden={!isOpen}>{item.answer}</div>
            </div>;
          })}
        </div>)}
      </div>
    </div>
  </section>;
}
