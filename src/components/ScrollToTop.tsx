import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { affichageImmediat } from "@/lib/page-prete";

/** Remonte en haut à chaque changement de page. */
export default function ScrollToTop() {
  const { pathname } = useLocation();
  // Page préparée pendant la build : le visiteur la lit peut-être déjà (ou son lien porte une ancre), on n'y touche pas.
  const dejaLue = useRef(affichageImmediat() ? pathname : null);

  useEffect(() => {
    if (dejaLue.current === pathname) return;
    dejaLue.current = null;
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
