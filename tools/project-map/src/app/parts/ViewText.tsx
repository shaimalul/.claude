import { createContext, useContext } from 'react';
import type { PageView } from '../../core/pageTypes.ts';

/** The heading and note the recipe wrote for the view being drawn; a view's own computed text is the fallback */
export const ViewTextContext = createContext<Pick<PageView, 'title' | 'note'>>({});

export const useViewText = () => useContext(ViewTextContext);
