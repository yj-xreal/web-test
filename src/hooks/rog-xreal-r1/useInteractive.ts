'use client';

import { useState, useCallback } from 'react';

// Generic tab management hook
export function useTabs(defaultTab: string) {
  const [activeTab, setActiveTab] = useState(defaultTab);

  const switchTab = useCallback((tabId: string) => {
    setActiveTab(tabId);
  }, []);

  const isActive = useCallback((tabId: string) => activeTab === tabId, [activeTab]);

  return {
    activeTab,
    switchTab,
    isActive,
    getAriaSelected: (tabId: string) => (isActive(tabId) ? 'true' : 'false'),
    getAriaCurrent: (tabId: string) => (isActive(tabId) ? 'true' : 'false')
  };
}

// Nested tab management (for Console section GamePlus)
export function useNestedTabs(parentDefault: string, childDefault: string) {
  const parentTabs = useTabs(parentDefault);
  const childTabs = useTabs(childDefault);

  const switchParentTab = useCallback(
    (tabId: string) => {
      parentTabs.switchTab(tabId);
      if (tabId !== parentTabs.activeTab) {
        childTabs.switchTab(childDefault);
      }
    },
    [parentTabs, childTabs, childDefault]
  );

  return {
    parent: {
      ...parentTabs,
      switchTab: switchParentTab
    },
    child: childTabs
  };
}

// Accordion/FAQ hook
export function useAccordion() {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggle = useCallback((id: string) => {
    setExpandedId(prev => (prev === id ? null : id));
  }, []);

  const expand = useCallback((id: string) => {
    setExpandedId(id);
  }, []);

  const collapse = useCallback(() => {
    setExpandedId(null);
  }, []);

  const isExpanded = useCallback((id: string) => expandedId === id, [expandedId]);

  return {
    expandedId,
    toggle,
    expand,
    collapse,
    isExpanded,
    getAriaExpanded: (id: string) => (isExpanded(id) ? 'true' : 'false')
  };
}

// Multi-group accordion (allows multiple sections to be expanded)
export function useMultiAccordion() {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggle = useCallback((id: string) => {
    setExpandedIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  }, []);

  const isExpanded = useCallback((id: string) => expandedIds.has(id), [expandedIds]);

  return {
    toggle,
    isExpanded,
    getAriaExpanded: (id: string) => (isExpanded(id) ? 'true' : 'false')
  };
}
