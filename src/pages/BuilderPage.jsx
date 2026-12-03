import { useState, useEffect, useLayoutEffect, useRef, useCallback, Fragment } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Home,
  Save,
  Printer,
  Download,
  Copy,
  Check,
  Undo2,
  Redo2,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { usePWA } from '../components/PWAContext';
import {
  OnCampusEditor,
  OnCampusPreview
} from '../components/templates/OnCampus';
import {
  ModernCreativeEditor,
  ModernCreativePreview
} from '../components/templates/ModernCreative';
import {
  CorporateMinimalEditor,
  CorporateMinimalPreview
} from '../components/templates/CorporateMinimal';
import {
  DEFAULT_RESUME_DATA,
  MODERN_CREATIVE_SAMPLE_DATA,
  CORPORATE_MINIMAL_SAMPLE_DATA,
  THEME_COLOR_OPTIONS,
  PAPER_LAYOUTS
} from '../utils/constants';
import {
  isPlaceholderImage
} from '../utils/helpers';

const ActionButton = ({
  onClick,
  className = "",
  label,
  children,
  disabled,
  showTooltipOnHover = false,
  style,
  ...rest
}) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const timerRef = useRef(null);
  const hasLongPressed = useRef(false);

  const startPress = (e) => {
    if (e.type === 'mousedown' && e.button !== 0) return;

    hasLongPressed.current = false;
    timerRef.current = setTimeout(() => {
      hasLongPressed.current = true;
      setShowTooltip(true);
      if (navigator.vibrate) {
        try {
          navigator.vibrate(50);
        } catch (err) {
          void err;
        }
      }
    }, 500);
  };

  const endPress = (e) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setShowTooltip(false);

    if (hasLongPressed.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleMouseEnter = () => {
    if (showTooltipOnHover) {
      setShowTooltip(true);
    }
  };

  const handleMouseLeave = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setShowTooltip(false);
  };

  const handleClick = (e) => {
    if (hasLongPressed.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (onClick && !disabled) {
      onClick(e);
    }
  };

  return (
    <button
      onClick={handleClick}
      onMouseDown={startPress}
      onMouseUp={endPress}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onTouchStart={startPress}
      onTouchEnd={endPress}
      onTouchMove={endPress}
      onTouchCancel={endPress}
      disabled={disabled}
      style={style}
      className={`relative whitespace-nowrap shrink-0 inline-flex items-center justify-center select-none ${className}`}
      {...rest}
    >
      {children}
      {showTooltip && (
        <span className="absolute top-full left-1/2 -translate-x-1/2 mt-2 bg-slate-900 text-white text-xs px-2.5 py-1 rounded shadow-lg whitespace-nowrap z-50 animate-fade-in font-medium pointer-events-none">
          {label}
        </span>
      )}
    </button>
  );
};

const BuilderPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const selectedTemplate = searchParams.get('template') || 'on-campus';
  const { isInstallable, installApp } = usePWA();

  const [resumeData, setResumeData] = useState(() => {
    const uploaded = sessionStorage.getItem('uploadedResumeData');
    if (uploaded) {
      try {
        const data = JSON.parse(uploaded);
        sessionStorage.removeItem('uploadedResumeData');
        return data;
      } catch (e) {
        console.error("Failed to parse uploaded resume data:", e);
      }
    }
    return selectedTemplate === "modern-creative"
      ? MODERN_CREATIVE_SAMPLE_DATA
      : selectedTemplate === "corporate-minimal"
        ? CORPORATE_MINIMAL_SAMPLE_DATA
        : DEFAULT_RESUME_DATA;
  });

  const [isEditorExpanded, setIsEditorExpanded] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [zoomInputVal, setZoomInputVal] = useState("100%");
  const [isDownloading, setIsDownloading] = useState(false);
  const [themeColor, setThemeColor] = useState(() => {
    const uploadedColor = sessionStorage.getItem('uploadedThemeColor');
    if (uploadedColor) {
      sessionStorage.removeItem('uploadedThemeColor');
      return uploadedColor;
    }
    return "#2274a5";
  });
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showLogoSelectionModal, setShowLogoSelectionModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [showAndroidPrompt, setShowAndroidPrompt] = useState(false);
  const [showPageCountPrompt, setShowPageCountPrompt] = useState(false);
  const [pageCount, setPageCount] = useState(3);

  const resumePreviewRef = useRef(null);
  const previewContainerRef = useRef(null);
  const [previewSize, setPreviewSize] = useState({ width: 794, height: 1123 });

  const photoFileInputRef = useRef(null);
  const logoFileInputRef = useRef(null);
  const errorTimeoutRef = useRef(null);
  const toastTimeoutRef = useRef(null);

  const [unlockTableBorders, setUnlockTableBorders] = useState(() => {
    const uploadedBorders = sessionStorage.getItem('uploadedUnlockTableBorders');
    if (uploadedBorders !== null) {
      sessionStorage.removeItem('uploadedUnlockTableBorders');
      return uploadedBorders === 'true';
    }
    const saved = localStorage.getItem(`suyavivaram_unlockTableBorders_${selectedTemplate}`);
    return saved === 'true';
  });
  const [dateItalics, setDateItalics] = useState(() => {
    const uploadedItalics = sessionStorage.getItem('uploadedDateItalics');
    if (uploadedItalics !== null) {
      sessionStorage.removeItem('uploadedDateItalics');
      return uploadedItalics === 'true';
    }
    const saved = localStorage.getItem(`suyavivaram_dateItalics_${selectedTemplate}`);
    return saved === null ? true : saved === 'true';
  });

  const [selectedPaperLayout, setSelectedPaperLayout] = useState(() => {
    const saved = localStorage.getItem(`suyavivaram_paperLayout_${selectedTemplate}`);
    return (saved && PAPER_LAYOUTS[saved]) ? saved : 'a4';
  });

  useEffect(() => {
    if (selectedTemplate === "modern-creative") {
      localStorage.setItem(`suyavivaram_paperLayout_${selectedTemplate}`, selectedPaperLayout);
    }
  }, [selectedPaperLayout, selectedTemplate]);

  useLayoutEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      if (el.offsetWidth > 0 && el.offsetHeight > 0) {
        setPreviewSize(prev => {
          if (prev.width === el.offsetWidth && prev.height === el.offsetHeight) {
            return prev;
          }
          return { width: el.offsetWidth, height: el.offsetHeight };
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [selectedTemplate, selectedPaperLayout, pageCount, resumeData]);
  const [overflowingSections, setOverflowingSections] = useState([]);

  const handleOverflowSectionsChange = useCallback((sections) => {
    setOverflowingSections(prev => {
      if (prev.length === sections.length && prev.every((val, i) => val === sections[i])) {
        return prev;
      }
      return sections;
    });
  }, []);
  const [hasChanges, setHasChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState("Saved");
  const [draftAvailable, setDraftAvailable] = useState(false);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const isInitialMount = useRef(true);
  const [copiedEmDash, setCopiedEmDash] = useState(false);
  const emDashTimeoutRef = useRef(null);

  // Responsive mobile detection
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768 || /Mobi|Android|iPhone|iPad|iPod|Windows Phone/.test(navigator.userAgent);
  });

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768 || /Mobi|Android|iPhone|iPad|iPod|Windows Phone/.test(navigator.userAgent));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Bottom tray state for mobile
  const [trayHeight, setTrayHeight] = useState(() => {
    if (typeof window !== 'undefined') {
      return Math.round(window.innerHeight * 0.55);
    }
    return 420;
  });
  const [preferredHeight, setPreferredHeight] = useState(() => {
    if (typeof window !== 'undefined') {
      return Math.round(window.innerHeight * 0.55);
    }
    return 420;
  });
  const [isTrayCollapsed, setIsTrayCollapsed] = useState(false);
  const [isTrayFullscreen, setIsTrayFullscreen] = useState(false);
  const [isDraggingTray, setIsDraggingTray] = useState(false);

  const dragStartYRef = useRef(0);
  const dragStartHeightRef = useRef(0);
  const lastDragYRef = useRef(0);
  const lastDragTimeRef = useRef(0);
  const dragVelocityRef = useRef(0);
  const isPointerDownRef = useRef(false);

  const downArrowPointerStartY = useRef(0);
  const downArrowHasDragged = useRef(false);

  // Undo / Redo history state
  const historyRef = useRef([]);
  const historyIndexRef = useRef(-1);
  const isHistoryNavigatingRef = useRef(false);
  const historyDebounceTimerRef = useRef(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const updateCanUndoRedo = useCallback(() => {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }, []);

  const initHistory = useCallback((data, theme, borders, italics) => {
    const initialEntry = {
      resumeData: JSON.parse(JSON.stringify(data)),
      themeColor: theme,
      unlockTableBorders: borders,
      dateItalics: italics
    };
    historyRef.current = [initialEntry];
    historyIndexRef.current = 0;
    updateCanUndoRedo();
  }, [updateCanUndoRedo]);

  const handleCopyEmDash = () => {
    navigator.clipboard.writeText("–");
    setCopiedEmDash(true);
    if (emDashTimeoutRef.current) {
      clearTimeout(emDashTimeoutRef.current);
    }
    emDashTimeoutRef.current = setTimeout(() => {
      setCopiedEmDash(false);
    }, 1500);
  };

  // Auto-expand editor when a section is clicked in the preview
  useEffect(() => {
    const handleOpenSection = () => {
      if (isMobile) {
        setIsTrayCollapsed(false);
        if (trayHeight < window.innerHeight * 0.35) {
          setTrayHeight(Math.round(window.innerHeight * 0.55));
        }
      } else {
        setIsEditorExpanded(true);
      }
    };
    window.addEventListener('open-resume-section', handleOpenSection);
    return () => {
      window.removeEventListener('open-resume-section', handleOpenSection);
    };
  }, [isMobile, trayHeight]);

  // Check draft existence and query param
  useEffect(() => {
    const draft = localStorage.getItem(`suyavivaram_resume_${selectedTemplate}`);
    if (draft) {
      setDraftAvailable(true);
    }

    const draftParam = searchParams.get('draft');
    const uploaded = sessionStorage.getItem('uploadedResumeData');

    if (draftParam === 'true' && draft) {
      try {
        const parsed = JSON.parse(draft);
        isInitialMount.current = true;
        setResumeData(parsed);
        const savedTheme = localStorage.getItem(`suyavivaram_theme_${selectedTemplate}`);
        if (savedTheme) {
          setThemeColor(savedTheme);
        }
        const savedBorders = localStorage.getItem(`suyavivaram_unlockTableBorders_${selectedTemplate}`);
        if (savedBorders !== null) {
          setUnlockTableBorders(savedBorders === 'true');
        }
        const savedDateItalics = localStorage.getItem(`suyavivaram_dateItalics_${selectedTemplate}`);
        if (savedDateItalics !== null) {
          setDateItalics(savedDateItalics === 'true');
        }
        initHistory(
          parsed,
          savedTheme || themeColor,
          savedBorders !== null ? savedBorders === 'true' : unlockTableBorders,
          savedDateItalics !== null ? savedDateItalics === 'true' : dateItalics
        );
        setDraftAvailable(false);
        setSaveStatus("Saved");
        setHasChanges(false);
      } catch (e) {
        console.error("Failed to parse draft from localStorage:", e);
      }
    } else if (draft && !uploaded) {
      setShowRestoreModal(true);
    } else {
      initHistory(resumeData, themeColor, unlockTableBorders, dateItalics);
    }
  }, [selectedTemplate, searchParams, initHistory]);

  // Set initial mount to false after 200ms to ignore initial react-state render updates
  useEffect(() => {
    const timer = setTimeout(() => {
      isInitialMount.current = false;
    }, 200);
    return () => clearTimeout(timer);
  }, []);

  // Update document title dynamically so printing in the same tab gets the correct default filename
  useEffect(() => {
    const name = resumeData.personalDetails?.name || "";
    if (selectedTemplate === "on-campus") {
      const rollNo = (resumeData.personalDetails?.rollNo || "").trim();
      const toPascalCase = (str) => {
        if (!str) return "";
        return str
          .trim()
          .split(/[\s_-]+/)
          .map(word => {
            const cleanWord = word.replace(/[^a-zA-Z0-9]/g, "");
            if (!cleanWord) return "";
            return cleanWord.charAt(0).toUpperCase() + cleanWord.slice(1).toLowerCase();
          })
          .join("");
      };
      const pascalName = toPascalCase(name);
      if (rollNo) {
        document.title = `${rollNo}_${pascalName}`;
      } else {
        document.title = pascalName || "Suyavivaram - Resume Builder";
      }
    } else {
      document.title = name ? `${name}'s Resume - Suyavivaram` : "Suyavivaram - Resume Builder";
    }

    return () => {
      document.title = "Suyavivaram (சுயவிவரம்) - Build your resume in minutes";
    };
  }, [resumeData.personalDetails?.name, resumeData.personalDetails?.rollNo, selectedTemplate]);

  // Track user edits/changes and capture history
  useEffect(() => {
    if (isInitialMount.current) {
      return;
    }
    if (!showRestoreModal) {
      setHasChanges(true);
    }

    if (isHistoryNavigatingRef.current) return;

    if (historyRef.current.length === 0) {
      initHistory(resumeData, themeColor, unlockTableBorders, dateItalics);
      return;
    }

    if (historyDebounceTimerRef.current) {
      clearTimeout(historyDebounceTimerRef.current);
    }

    historyDebounceTimerRef.current = setTimeout(() => {
      const currentState = {
        resumeData: JSON.parse(JSON.stringify(resumeData)),
        themeColor,
        unlockTableBorders,
        dateItalics
      };

      const currentHistory = historyRef.current;
      const currentIndex = historyIndexRef.current;

      if (currentIndex >= 0 && currentIndex < currentHistory.length) {
        if (JSON.stringify(currentHistory[currentIndex]) === JSON.stringify(currentState)) {
          return;
        }
      }

      const nextHistory = currentHistory.slice(0, currentIndex + 1);
      nextHistory.push(currentState);
      if (nextHistory.length > 50) {
        nextHistory.shift();
      }

      historyRef.current = nextHistory;
      historyIndexRef.current = nextHistory.length - 1;
      updateCanUndoRedo();
    }, 400);

    return () => {
      if (historyDebounceTimerRef.current) {
        clearTimeout(historyDebounceTimerRef.current);
      }
    };
  }, [resumeData, themeColor, unlockTableBorders, dateItalics, showRestoreModal, initHistory, updateCanUndoRedo]);

  const handleUndo = useCallback(() => {
    if (historyDebounceTimerRef.current) {
      clearTimeout(historyDebounceTimerRef.current);
      historyDebounceTimerRef.current = null;

      const currentState = {
        resumeData: JSON.parse(JSON.stringify(resumeData)),
        themeColor,
        unlockTableBorders,
        dateItalics
      };
      const currentHistory = historyRef.current;
      const currentIndex = historyIndexRef.current;
      if (currentIndex >= 0 && JSON.stringify(currentHistory[currentIndex]) !== JSON.stringify(currentState)) {
        const nextHistory = currentHistory.slice(0, currentIndex + 1);
        nextHistory.push(currentState);
        if (nextHistory.length > 50) nextHistory.shift();
        historyRef.current = nextHistory;
        historyIndexRef.current = nextHistory.length - 1;
      }
    }

    if (historyIndexRef.current <= 0) return;

    const targetIndex = historyIndexRef.current - 1;
    const targetState = historyRef.current[targetIndex];
    if (!targetState) return;

    isHistoryNavigatingRef.current = true;
    historyIndexRef.current = targetIndex;

    setResumeData(JSON.parse(JSON.stringify(targetState.resumeData)));
    if (targetState.themeColor) setThemeColor(targetState.themeColor);
    if (targetState.unlockTableBorders !== undefined) setUnlockTableBorders(targetState.unlockTableBorders);
    if (targetState.dateItalics !== undefined) setDateItalics(targetState.dateItalics);

    updateCanUndoRedo();

    setTimeout(() => {
      isHistoryNavigatingRef.current = false;
    }, 50);
  }, [resumeData, themeColor, unlockTableBorders, dateItalics, updateCanUndoRedo]);

  const handleRedo = useCallback(() => {
    if (historyDebounceTimerRef.current) {
      clearTimeout(historyDebounceTimerRef.current);
      historyDebounceTimerRef.current = null;
    }

    if (historyIndexRef.current >= historyRef.current.length - 1) return;

    const targetIndex = historyIndexRef.current + 1;
    const targetState = historyRef.current[targetIndex];
    if (!targetState) return;

    isHistoryNavigatingRef.current = true;
    historyIndexRef.current = targetIndex;

    setResumeData(JSON.parse(JSON.stringify(targetState.resumeData)));
    if (targetState.themeColor) setThemeColor(targetState.themeColor);
    if (targetState.unlockTableBorders !== undefined) setUnlockTableBorders(targetState.unlockTableBorders);
    if (targetState.dateItalics !== undefined) setDateItalics(targetState.dateItalics);

    updateCanUndoRedo();

    setTimeout(() => {
      isHistoryNavigatingRef.current = false;
    }, 50);
  }, [updateCanUndoRedo]);

  // Bottom Tray touch & pointer handlers
  const handleTrayPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('button')) return;

    isPointerDownRef.current = true;
    dragStartYRef.current = e.clientY;
    dragStartHeightRef.current = trayHeight;
    lastDragYRef.current = e.clientY;
    lastDragTimeRef.current = Date.now();
    dragVelocityRef.current = 0;
    setIsDraggingTray(true);

    if (e.currentTarget.setPointerCapture && e.pointerId !== undefined) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (err) {
        void err;
      }
    }
  };

  const handleTrayPointerMove = (e) => {
    if (!isPointerDownRef.current) return;

    const now = Date.now();
    const dt = now - lastDragTimeRef.current;
    const dy = e.clientY - lastDragYRef.current;
    if (dt > 10) {
      dragVelocityRef.current = dy / dt;
      lastDragYRef.current = e.clientY;
      lastDragTimeRef.current = now;
    }

    const totalDeltaY = dragStartYRef.current - e.clientY;
    const rawHeight = dragStartHeightRef.current + totalDeltaY;
    const clampedHeight = Math.max(0, Math.min(window.innerHeight, rawHeight));

    setTrayHeight(clampedHeight);
    setIsTrayFullscreen(clampedHeight >= window.innerHeight * 0.8);
  };

  const handleTrayPointerUp = (e) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    setIsDraggingTray(false);

    const screenH = window.innerHeight;
    const heightRatio = trayHeight / screenH;
    const velocity = dragVelocityRef.current;

    // Fast upward flick (< -0.4 px/ms) or reached > 80% screen height -> FULLSCREEN
    if (velocity < -0.4 || heightRatio >= 0.8) {
      setTrayHeight(screenH);
      setIsTrayFullscreen(true);
      setIsTrayCollapsed(false);
    }
    // Fast downward flick (> 0.4 px/ms) or dragged below 18% screen height -> COLLAPSE FULLY
    else if (velocity > 0.4 || heightRatio <= 0.18) {
      setIsTrayCollapsed(true);
      setIsTrayFullscreen(false);
    }
    // Otherwise stay at the preferred dragged height
    else {
      const finalHeight = Math.max(Math.round(screenH * 0.25), Math.min(Math.round(screenH * 0.79), trayHeight));
      setTrayHeight(finalHeight);
      setPreferredHeight(finalHeight);
      setIsTrayFullscreen(false);
      setIsTrayCollapsed(false);
    }
  };

  const handleDownArrowPointerDown = (e) => {
    downArrowPointerStartY.current = e.clientY;
    downArrowHasDragged.current = false;
  };

  const handleDownArrowPointerMove = (e) => {
    if (Math.abs(e.clientY - downArrowPointerStartY.current) > 6) {
      downArrowHasDragged.current = true;
      if (!isPointerDownRef.current) {
        isPointerDownRef.current = true;
        dragStartYRef.current = e.clientY;
        dragStartHeightRef.current = trayHeight;
        lastDragYRef.current = e.clientY;
        lastDragTimeRef.current = Date.now();
        dragVelocityRef.current = 0;
        setIsDraggingTray(true);
      }
    }
  };

  const handleDownArrowClick = (e) => {
    if (downArrowHasDragged.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (isTrayFullscreen) {
      const targetHeight = preferredHeight && preferredHeight < window.innerHeight * 0.8
        ? preferredHeight
        : Math.round(window.innerHeight * 0.55);
      setTrayHeight(targetHeight);
      setIsTrayFullscreen(false);
    } else {
      setIsTrayCollapsed(true);
    }
  };

  const handleToggleFullscreen = () => {
    const screenH = window.innerHeight;
    if (isTrayFullscreen) {
      const targetHeight = preferredHeight && preferredHeight < screenH * 0.8
        ? preferredHeight
        : Math.round(screenH * 0.55);
      setTrayHeight(targetHeight);
      setIsTrayFullscreen(false);
    } else {
      setTrayHeight(screenH);
      setIsTrayFullscreen(true);
      setIsTrayCollapsed(false);
    }
  };

  // Autosave
  useEffect(() => {
    if (!hasChanges || showRestoreModal) {
      return;
    }

    setSaveStatus("Saving...");

    const timer = setTimeout(() => {
      try {
        localStorage.setItem(`suyavivaram_resume_${selectedTemplate}`, JSON.stringify(resumeData));
        localStorage.setItem(`suyavivaram_theme_${selectedTemplate}`, themeColor);
        localStorage.setItem(`suyavivaram_timestamp_${selectedTemplate}`, Date.now().toString());
        localStorage.setItem(`suyavivaram_dateItalics_${selectedTemplate}`, String(dateItalics));
        localStorage.setItem(`suyavivaram_unlockTableBorders_${selectedTemplate}`, String(unlockTableBorders));
        setSaveStatus("Saved");
        setDraftAvailable(false);
      } catch (e) {
        console.error("Failed to autosave draft:", e);
        setSaveStatus("Error saving");
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [resumeData, themeColor, dateItalics, unlockTableBorders, selectedTemplate, hasChanges, showRestoreModal]);

  const loadDraftData = () => {
    const draft = localStorage.getItem(`suyavivaram_resume_${selectedTemplate}`);
    if (draft) {
      try {
        const parsed = JSON.parse(draft);
        isInitialMount.current = true;
        setResumeData(parsed);
        const savedTheme = localStorage.getItem(`suyavivaram_theme_${selectedTemplate}`);
        if (savedTheme) {
          setThemeColor(savedTheme);
        }
        const savedBorders = localStorage.getItem(`suyavivaram_unlockTableBorders_${selectedTemplate}`);
        if (savedBorders !== null) {
          setUnlockTableBorders(savedBorders === 'true');
        }
        const savedDateItalics = localStorage.getItem(`suyavivaram_dateItalics_${selectedTemplate}`);
        if (savedDateItalics !== null) {
          setDateItalics(savedDateItalics === 'true');
        }
        initHistory(
          parsed,
          savedTheme || themeColor,
          savedBorders !== null ? savedBorders === 'true' : unlockTableBorders,
          savedDateItalics !== null ? savedDateItalics === 'true' : dateItalics
        );
        setDraftAvailable(false);
        setSaveStatus("Saved");
        setHasChanges(false);
        setTimeout(() => {
          isInitialMount.current = false;
        }, 100);
      } catch (e) {
        console.error("Failed to load draft:", e);
      }
    }
  };

  const handleRestoreDraft = () => {
    loadDraftData();
    setShowRestoreModal(false);
  };

  const handleStartFresh = () => {
    setShowRestoreModal(false);
    setUnlockTableBorders(false);
    setDateItalics(true);
    setHasChanges(false);
    setSaveStatus("Saved");
    initHistory(resumeData, themeColor, false, true);
  };

  // beforeunload warning
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasChanges) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to discard them?';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasChanges]);

  useEffect(() => {
    setZoomInputVal(`${Math.round(zoomLevel * 100)}%`);
  }, [zoomLevel]);

  useEffect(() => {
    if (isMobile) {
      setZoomLevel(0.45);
      setZoomInputVal("45%");
    }
  }, [isMobile]);

  const triggerPhotoUpload = () => photoFileInputRef.current?.click();
  const openLogoSelection = () => setShowLogoSelectionModal(true);
  const selectDefaultLogo = () => {
    const defaultLogo = "assets/images/NITTLogo.png";
    setResumeData(prev => ({
      ...prev,
      personalDetails: { ...prev.personalDetails, logo: defaultLogo }
    }));
    setShowLogoSelectionModal(false);
  };
  const triggerLogoUpload = () => {
    logoFileInputRef.current?.click();
    setShowLogoSelectionModal(false);
  };

  const validateUploads = () => {
    const isPhotoPlaceholder = isPlaceholderImage(resumeData.personalDetails.photo);
    const isLogoPlaceholder = isPlaceholderImage(resumeData.personalDetails.logo);
    if (selectedTemplate === "on-campus") {
      if (isPhotoPlaceholder && isLogoPlaceholder) return "Please select a profile photo and the institute logo before saving as PDF.";
      if (isPhotoPlaceholder) return "Please select a profile photo before saving as PDF.";
      if (isLogoPlaceholder) return "Please select the institute logo before saving as PDF.";
    } else if (selectedTemplate === "modern-creative" && isPhotoPlaceholder) {
      return "Please select a profile photo before saving as PDF.";
    }
    return null;
  };

  const showBannerError = (msg) => {
    if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    setErrorMessage(msg);
    errorTimeoutRef.current = window.setTimeout(() => {
      setErrorMessage(null);
      errorTimeoutRef.current = null;
    }, 6000);
  };

  const showToast = (msg, duration = 6000) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, duration);
  };

  const triggerPrint = () => {
    const previewEl = resumePreviewRef.current?.getHtmlForPdf();
    if (!previewEl) {
      console.error("Resume container not found for PDF generation.");
      showBannerError("Could not generate PDF. Please try again.");
      return;
    }

    const pages = previewEl.querySelectorAll(".resume-page-container");
    if (pages.length === 0) {
      console.error("No pages found to download.");
      showBannerError("There is no content to save as a PDF.");
      return;
    }

    setIsDownloading(true);

    try {
      // Remove any existing print root just in case
      const existing = document.getElementById("print-only-root");
      if (existing) {
        existing.remove();
      }

      const printRoot = document.createElement("div");
      printRoot.id = "print-only-root";

      pages.forEach(page => {
        const clone = page.cloneNode(true);
        // Clean up buttons and select prompts in the cloned pages
        clone.querySelectorAll('button, [aria-label^="Select"], .no-print').forEach(el => el.remove());
        printRoot.appendChild(clone);
      });

      document.body.appendChild(printRoot);

      // Inject dynamic page sizing if Modern Creative layout has a selected paper size
      if (selectedTemplate === "modern-creative") {
        const currentLayout = PAPER_LAYOUTS[selectedPaperLayout] || PAPER_LAYOUTS.a4;
        const printStyle = document.createElement("style");
        printStyle.id = "dynamic-print-page-style";
        printStyle.textContent = `
          @page {
            size: ${currentLayout.cssSize} !important;
            margin: 0 !important;
          }
          #print-only-root {
            width: ${currentLayout.widthMm}mm !important;
          }
          #print-only-root .resume-page-container {
            width: ${currentLayout.widthMm}mm !important;
            height: ${currentLayout.heightMm}mm !important;
            max-height: ${currentLayout.heightMm}mm !important;
          }
        `;
        printRoot.appendChild(printStyle);
      }

      // Wait for all images (photos, logos) in the print root to load
      const images = Array.from(printRoot.querySelectorAll('img'));
      const imagePromises = images.map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise(resolve => {
          img.onload = resolve;
          img.onerror = resolve;
        });
      });

      // Wait for fonts and images to be fully loaded
      Promise.all([...imagePromises, document.fonts.ready]).then(() => {
        setTimeout(() => {
          // Focus & print
          window.focus();
          window.print();

          // Set downloading state back to false after a safe delay
          // so the user can click print again, but do NOT remove printRoot yet
          // as the Android print spooler takes time to capture the DOM.
          setTimeout(() => {
            setIsDownloading(false);
          }, 2000);
        }, 300);
      }).catch(err => {
        console.error("Error waiting for print assets to load:", err);
        window.print();
        setIsDownloading(false);
      });

    } catch (e) {
      console.error("PDF printing failed", e);
      showBannerError(e.message || "An error occurred while preparing the PDF print layout.");
      const el = document.getElementById("print-only-root");
      if (el) {
        el.remove();
      }
      setIsDownloading(false);
    }
  };

  const handleDownloadPdf = async () => {
    const validationError = validateUploads();
    if (validationError) {
      showBannerError(validationError);
      return;
    }

    const previewEl = resumePreviewRef.current?.getHtmlForPdf();
    if (!previewEl) {
      console.error("Resume container not found for PDF generation.");
      showBannerError("Could not generate PDF. Please try again.");
      return;
    }

    const pages = previewEl.querySelectorAll(".resume-page-container");
    if (pages.length === 0) {
      console.error("No pages found to download.");
      showBannerError("There is no content to save as a PDF.");
      return;
    }

    // Detect Android, including when "Desktop Site" mode is enabled.
    // Android in Desktop Mode spoofs its platform as Linux, but retains touch-screen capability.
    // Genuine Linux desktops typically have navigator.maxTouchPoints as 0 or undefined.
    const isAndroid = /Android/i.test(navigator.userAgent) ||
      (/Linux/i.test(navigator.platform) && navigator.maxTouchPoints > 1);

    if (isAndroid) {
      if (selectedTemplate === "modern-creative" && selectedPaperLayout === "letter") {
        // Android print service defaults to Letter, so proceed as is without prompt
        if (pages.length > 2) {
          setPageCount(pages.length);
          setShowPageCountPrompt(true);
        } else {
          triggerPrint();
        }
      } else {
        setShowAndroidPrompt(true);
      }
    } else if (pages.length > 2) {
      setPageCount(pages.length);
      setShowPageCountPrompt(true);
    } else {
      triggerPrint();
    }
  };

  const handleSaveConfig = () => {
    try {
      const clonedResumeData = JSON.parse(JSON.stringify(resumeData));
      const images = {
        photo: "",
        logo: ""
      };

      if (clonedResumeData.personalDetails) {
        // Extract base64 photo if present
        if (clonedResumeData.personalDetails.photo && clonedResumeData.personalDetails.photo.startsWith("data:image")) {
          images.photo = clonedResumeData.personalDetails.photo;
          clonedResumeData.personalDetails.photo = "uploaded-photo";
        }

        // Extract base64 logo / handle NITT logo
        if (clonedResumeData.personalDetails.logo) {
          if (clonedResumeData.personalDetails.logo === "assets/images/NITTLogo.png") {
            images.logo = "NITTLogo";
            clonedResumeData.personalDetails.logo = "NITTLogo";
          } else if (clonedResumeData.personalDetails.logo.startsWith("data:image")) {
            images.logo = clonedResumeData.personalDetails.logo;
            clonedResumeData.personalDetails.logo = "uploaded-logo";
          }
        }
      }

      const config = {
        version: "1.0",
        layout: selectedTemplate,
        themeColor: themeColor,
        unlockTableBorders: unlockTableBorders,
        dateItalics: dateItalics,
        resumeData: clonedResumeData,
        images: images
      };

      const jsonStr = JSON.stringify(config, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const userName = resumeData.personalDetails?.name
        ? resumeData.personalDetails.name.trim().toLowerCase().replace(/\s+/g, "_")
        : "resume";
      link.href = url;
      link.download = `${userName}_suyavivaram_config.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // Trigger toast only after the save window closes (on window focus regain, or fallback timeout)
      let toastShown = false;
      const triggerToast = () => {
        if (toastShown) return;
        toastShown = true;
        showToast("You have saved the config! To load it later, use 'Load Saved JSON' on homepage. To save PDF, use the PDF button.", 10000);
        window.removeEventListener('focus', triggerToast);
      };
      window.addEventListener('focus', triggerToast);
      setTimeout(triggerToast, 10000); // 10-second fallback if window focus didn't change
    } catch (error) {
      console.error("Failed to save configuration:", error);
      showBannerError("Failed to save configuration.");
    }
  };

  // Hijack Ctrl + S (save), Ctrl + Z (undo), Ctrl + Y / Ctrl + Shift + Z (redo)
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      const isCtrlOrCmd = e.ctrlKey || e.metaKey;
      if (!isCtrlOrCmd) return;

      const key = e.key.toLowerCase();
      if (key === 's' && !e.shiftKey) {
        e.preventDefault();
        handleSaveConfig();
      } else if (key === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if (key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [handleSaveConfig, handleUndo, handleRedo]);

  const handleZoomInputChange = (e) => setZoomInputVal(e.target.value);

  const applyZoomInput = () => {
    let val = parseFloat(zoomInputVal.replace(/%/g, "").trim());
    if (isNaN(val)) {
      setZoomInputVal(`${Math.round(zoomLevel * 100)}%`);
    } else {
      val = Math.max(20, Math.min(500, val));
      setZoomLevel(val / 100);
    }
  };

  const handleZoomInputBlur = () => applyZoomInput();

  const handleZoomInputKeyDown = (e) => {
    if (e.key === "Enter") {
      applyZoomInput();
      e.target.blur();
    } else if (e.key === "Escape") {
      setZoomInputVal(`${Math.round(zoomLevel * 100)}%`);
      e.target.blur();
    }
  };

  const handleHome = () => {
    navigate('/');
  };

  // Reusable editor content renderer (used by both desktop sidebar and mobile bottom tray)
  const renderEditorContent = () => (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white">
      {/* Status bar */}
      <div className="sticky top-0 z-20 bg-slate-50 border-b border-gray-100 px-3 sm:px-4 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm backdrop-blur-md shrink-0">
        <div className="flex items-center gap-2">
          {/* Undo / Redo in editor */}
          <div className="flex items-center gap-1 border-r border-slate-200 pr-2 mr-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo change (Ctrl+Z)"
              aria-label="Undo"
              className={`p-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center transition-all whitespace-nowrap shrink-0 ${canUndo
                ? "bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:scale-95 shadow-sm cursor-pointer"
                : "bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed opacity-50"
                }`}
            >
              <Undo2 className="h-3.5 w-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo change (Ctrl+Y)"
              aria-label="Redo"
              className={`p-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center transition-all whitespace-nowrap shrink-0 ${canRedo
                ? "bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:scale-95 shadow-sm cursor-pointer"
                : "bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed opacity-50"
                }`}
            >
              <Redo2 className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full shrink-0 ${saveStatus === "Saving..." ? "bg-amber animate-ping" : saveStatus === "Saved" ? "bg-emerald" : "bg-paprika"}`} />
            <span className="text-xs font-semibold text-dimgrey whitespace-nowrap">
              {saveStatus === "Saving..." ? "Saving draft..." : saveStatus === "Saved" ? "Draft saved" : "Changes not saved"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyEmDash}
            className={`text-xs px-2.5 py-1 rounded font-semibold border transition-all flex items-center gap-1 active:scale-95 whitespace-nowrap shrink-0 ${copiedEmDash
              ? "bg-green-50 border-green-200 text-green-600 shadow-sm"
              : "bg-slate-100 border-slate-200 hover:bg-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            title="Copy em dash (–) to clipboard"
          >
            {copiedEmDash ? (
              <Check className="h-3.5 w-3.5 text-green-600 shrink-0" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            )}
            <span className="whitespace-nowrap">{copiedEmDash ? "Copied!" : "Copy"}: –</span>
          </button>
          {draftAvailable && (
            <button
              onClick={loadDraftData}
              className="text-xs bg-cerulean text-white px-2.5 py-1 rounded font-bold hover:bg-cerulean/90 shadow-sm transition-all whitespace-nowrap shrink-0"
            >
              Continue Editing
            </button>
          )}
          {/* Date italics toggle */}
          <label className="flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap shrink-0 ml-1" title="Toggle italic style on dates rendered from the &lt;date&gt; shorthand">
            <input
              type="checkbox"
              id="date-italics-toggle"
              checked={dateItalics}
              onChange={e => setDateItalics(e.target.checked)}
              className="w-3.5 h-3.5 accent-cerulean cursor-pointer shrink-0"
            />
            <span className="text-xs font-semibold text-dimgrey italic whitespace-nowrap">Date italics</span>
          </label>
        </div>
      </div>

      {/* Editor Content Area */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-2 sm:p-4">
        {selectedTemplate === "on-campus" ? (
          <OnCampusEditor
            resumeData={resumeData}
            setResumeData={setResumeData}
            photoFileInputRef={photoFileInputRef}
            logoFileInputRef={logoFileInputRef}
            unlockTableBorders={unlockTableBorders}
            setUnlockTableBorders={setUnlockTableBorders}
            overflowingSections={overflowingSections}
          />
        ) : selectedTemplate === "modern-creative" ? (
          <ModernCreativeEditor
            resumeData={resumeData}
            setResumeData={setResumeData}
            photoFileInputRef={photoFileInputRef}
            logoFileInputRef={logoFileInputRef}
          />
        ) : (
          <CorporateMinimalEditor
            resumeData={resumeData}
            setResumeData={setResumeData}
          />
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className="flex h-screen bg-gray-200 overflow-hidden w-full relative">
        {/* --- Desktop Sidebar layout container --- */}
        {!isMobile && (
          <aside className={`transition-all duration-300 ease-in-out bg-white shadow-lg flex-shrink-0 relative ${isEditorExpanded ? "w-full md:w-[500px]" : "w-0"} overflow-hidden h-screen`}>
            {renderEditorContent()}
          </aside>
        )}

        {/* --- Main live preview pane --- */}
        <main className={`flex-1 p-2 sm:p-6 md:p-8 overflow-auto flex flex-col w-full ${isMobile ? "pb-28" : ""}`}>
          {/* --- Sticky Toolbar Centering Wrapper (anchors toolbar horizontally even during horizontal scroll) --- */}
          <div className="sticky top-0 left-0 w-full flex justify-center z-20 pointer-events-none mb-4 shrink-0">
            <div className="pointer-events-auto bg-white p-1.5 sm:p-2 rounded-xl shadow-md flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-[calc(100vw-1rem)] sm:max-w-fit">
              {/* Group 1: Navigation, Undo/Redo & Zoom Controls */}
              <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap shrink-0">
                <ActionButton
                  onClick={handleHome}
                  label="Home"
                  className="h-7 sm:h-8 px-2 sm:px-3 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm flex items-center justify-center gap-1.5"
                >
                  <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span className="hidden sm:inline whitespace-nowrap">Home</span>
                </ActionButton>

                {/* Undo / Redo in preview toolbar whenever only one can be shown at a time */}
                {(isMobile || !isEditorExpanded) && (
                  <div className="flex items-center gap-1 border-l border-r border-gray-200 px-1 mx-0.5">
                    <ActionButton
                      onClick={handleUndo}
                      disabled={!canUndo}
                      label="Undo (Ctrl+Z)"
                      showTooltipOnHover={true}
                      className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded text-sm flex items-center justify-center gap-1 transition-all ${canUndo
                        ? "bg-slate-100 text-slate-700 hover:bg-slate-200 active:scale-95 shadow-sm"
                        : "bg-slate-50 text-slate-300 cursor-not-allowed opacity-60"
                        }`}
                    >
                      <Undo2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                    </ActionButton>

                    <ActionButton
                      onClick={handleRedo}
                      disabled={!canRedo}
                      label="Redo (Ctrl+Y)"
                      showTooltipOnHover={true}
                      className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded text-sm flex items-center justify-center gap-1 transition-all ${canRedo
                        ? "bg-slate-100 text-slate-700 hover:bg-slate-200 active:scale-95 shadow-sm"
                        : "bg-slate-50 text-slate-300 cursor-not-allowed opacity-60"
                        }`}
                    >
                      <Redo2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                    </ActionButton>
                  </div>
                )}

                <ActionButton
                  onClick={() => setZoomLevel(z => Math.max(0.2, z - 0.1))}
                  label="Zoom Out"
                  showTooltipOnHover={true}
                  className="h-7 sm:h-8 px-2 sm:px-3 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 font-bold flex items-center justify-center"
                >
                  -
                </ActionButton>
                <ActionButton
                  onClick={() => setZoomLevel(1)}
                  label="Reset Zoom"
                  showTooltipOnHover={true}
                  className="h-7 sm:h-8 px-2 sm:px-3 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-sm flex items-center justify-center"
                >
                  <span className="whitespace-nowrap">Reset</span>
                </ActionButton>
                <ActionButton
                  onClick={() => setZoomLevel(z => z + 0.1)}
                  label="Zoom In"
                  showTooltipOnHover={true}
                  className="h-7 sm:h-8 px-2 sm:px-3 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 font-bold flex items-center justify-center"
                >
                  +
                </ActionButton>
                <input
                  type="text"
                  value={zoomInputVal}
                  onChange={handleZoomInputChange}
                  onBlur={handleZoomInputBlur}
                  onKeyDown={handleZoomInputKeyDown}
                  className="h-7 sm:h-8 text-sm text-gray-600 w-12 sm:w-16 text-center bg-gray-50 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shrink-0"
                  aria-label="Zoom percentage"
                />
              </div>

              {/* Divider between groups on wide screens */}
              <div className="hidden lg:block h-6 w-px bg-gray-200 mx-0.5 shrink-0" />

              {/* Group 2: Customizations, Install, Save Config & PDF */}
              <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap shrink-0">
                {/* Color picker and Paper Layout selector for Modern Creative only */}
                {selectedTemplate === "modern-creative" && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="relative">
                      <ActionButton
                        onClick={() => setShowColorPicker(!showColorPicker)}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-white shadow-sm focus:outline-none ring-1 ring-gray-300 transition-transform hover:scale-105 shrink-0"
                        style={{ backgroundColor: themeColor }}
                        label="Change Theme Color"
                        showTooltipOnHover={true}
                      />
                      {showColorPicker && (
                        <Fragment>
                          <div className="fixed inset-0 z-10" onClick={() => setShowColorPicker(false)} />
                          <div className="absolute top-full mt-3 left-1/2 -translate-x-1/2 bg-white p-3 rounded-xl shadow-xl border border-gray-100 flex gap-2 z-20 animate-fade-in">
                            {THEME_COLOR_OPTIONS.map(opt => (
                              <button
                                key={opt.name}
                                onClick={() => { setThemeColor(opt.hex); setShowColorPicker(false); }}
                                className="w-8 h-8 rounded-full hover:scale-110 transition-transform ring-1 ring-gray-200 border-2 border-white shadow-sm shrink-0"
                                style={{ backgroundColor: opt.hex }}
                                title={opt.name}
                              />
                            ))}
                          </div>
                        </Fragment>
                      )}
                    </div>

                    <select
                      id="paper-layout-select"
                      value={selectedPaperLayout}
                      onChange={(e) => setSelectedPaperLayout(e.target.value)}
                      className="h-7 sm:h-8 px-1.5 sm:px-2 bg-white text-gray-700 rounded border border-gray-300 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm cursor-pointer shrink-0"
                      title="Select Paper Layout / Page Size"
                      aria-label="Select paper layout"
                    >
                      {Object.values(PAPER_LAYOUTS).map((layout) => (
                        <option key={layout.id} value={layout.id}>
                          {layout.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Install App Button */}
                {isInstallable && (
                  <ActionButton
                    onClick={installApp}
                    label="Install as an App"
                    className="h-7 sm:h-8 px-2 sm:px-3 bg-teal-600 hover:bg-teal-700 text-white rounded text-sm flex items-center justify-center gap-1.5 transition-colors animate-pulse shrink-0"
                  >
                    <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                    <span className="whitespace-nowrap">Install</span>
                  </ActionButton>
                )}

                {/* Save Configuration Button */}
                <ActionButton
                  onClick={handleSaveConfig}
                  label="Save Config"
                  className="h-7 sm:h-8 px-2 sm:px-3 bg-slate-700 hover:bg-slate-800 text-white rounded text-sm flex items-center justify-center gap-1.5 transition-colors shrink-0"
                >
                  <Save className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span className="whitespace-nowrap">Save Config</span>
                </ActionButton>

                {/* PDF Generation Button */}
                <ActionButton
                  onClick={handleDownloadPdf}
                  disabled={isDownloading}
                  label={isDownloading ? "Generating..." : "Save as PDF"}
                  className={`h-7 sm:h-8 px-2 sm:px-3 text-white rounded text-sm flex items-center justify-center gap-1.5 transition-colors shrink-0 ${isDownloading ? "bg-green-400 cursor-wait" : "bg-green-500 hover:bg-green-600"
                    }`}
                >
                  {isDownloading ? (
                    <svg className="animate-spin h-3.5 w-3.5 sm:h-4 sm:w-4 text-white shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  ) : (
                    <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  )}
                  <span className="whitespace-nowrap">{isDownloading ? "Generating..." : "PDF"}</span>
                </ActionButton>
              </div>
            </div>
          </div>

          {/* --- Scalable Preview Outer Sizing & Centering Wrapper --- */}
          <div className="min-w-full w-fit flex justify-center px-2 sm:px-4 py-4 shrink-0">
            <div
              style={{
                width: previewSize.width ? `${previewSize.width * zoomLevel}px` : "auto",
                height: previewSize.height ? `${previewSize.height * zoomLevel}px` : "auto",
              }}
              className="relative shrink-0 transition-[width,height] duration-200"
            >
              <div
                ref={previewContainerRef}
                style={{
                  transform: `scale(${zoomLevel})`,
                  transformOrigin: "top left",
                }}
                className="absolute top-0 left-0 w-max origin-top-left transition-transform duration-200 resume-preview-container"
              >
                {selectedTemplate === "on-campus" ? (
                  <OnCampusPreview
                    ref={resumePreviewRef}
                    resumeData={resumeData}
                    onPhotoUploadClick={triggerPhotoUpload}
                    onLogoUploadClick={openLogoSelection}
                    unlockTableBorders={unlockTableBorders}
                    setResumeData={setResumeData}
                    dateItalics={dateItalics}
                    onOverflowSectionsChange={handleOverflowSectionsChange}
                  />
                ) : selectedTemplate === "modern-creative" ? (
                  <ModernCreativePreview
                    ref={resumePreviewRef}
                    resumeData={resumeData}
                    themeColor={themeColor}
                    onPhotoUploadClick={triggerPhotoUpload}
                    isDownloading={isDownloading}
                    dateItalics={dateItalics}
                    paperLayout={PAPER_LAYOUTS[selectedPaperLayout] || PAPER_LAYOUTS.a4}
                  />
                ) : (
                  <CorporateMinimalPreview
                    ref={resumePreviewRef}
                    resumeData={resumeData}
                    dateItalics={dateItalics}
                  />
                )}
              </div>
            </div>
          </div>
        </main>

        {/* --- Mobile Bottom Tray and Dock Pull Button --- */}
        {isMobile && (
          <>
            {/* Docked button when tray is collapsed on mobile */}
            {isTrayCollapsed && (
              <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 animate-fade-in">
                <button
                  type="button"
                  onClick={() => {
                    setIsTrayCollapsed(false);
                    setTrayHeight(preferredHeight || Math.round(window.innerHeight * 0.55));
                  }}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-2xl font-bold text-sm flex items-center gap-2 border border-white/20 active:scale-95 transition-all whitespace-nowrap shadow-blue-500/30"
                  aria-label="Open Resume Editor"
                >
                  <ChevronUp className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">Edit Resume</span>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${saveStatus === "Saving..." ? "bg-amber animate-ping" : saveStatus === "Saved" ? "bg-emerald" : "bg-paprika"}`} />
                </button>
              </div>
            )}

            {/* Mobile Bottom Sheet Tray */}
            <div
              style={{
                height: isTrayCollapsed ? '0px' : `${trayHeight}px`,
                maxHeight: '100dvh',
                transition: isDraggingTray ? 'none' : 'height 0.3s cubic-bezier(0.16, 1, 0.3, 1), transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
              className={`fixed inset-x-0 bottom-0 z-40 bg-white shadow-2xl flex flex-col border-t border-slate-200 overflow-hidden ${isTrayFullscreen ? "rounded-t-none" : "rounded-t-2xl"
                } ${isTrayCollapsed ? "pointer-events-none translate-y-full" : "translate-y-0"}`}
            >
              {/* Sticky Drag Header (Always stays on screen even when editor is scrolled) */}
              <div
                onPointerDown={handleTrayPointerDown}
                onPointerMove={handleTrayPointerMove}
                onPointerUp={handleTrayPointerUp}
                onPointerCancel={handleTrayPointerUp}
                className="sticky top-0 z-30 bg-slate-100 border-b border-slate-200 px-4 py-2 flex items-center justify-between select-none touch-none cursor-grab active:cursor-grabbing shrink-0"
                style={{ touchAction: 'none' }}
              >
                {/* Down arrow for collapsing or dragging */}
                <button
                  type="button"
                  onPointerDown={handleDownArrowPointerDown}
                  onPointerMove={handleDownArrowPointerMove}
                  onClick={handleDownArrowClick}
                  className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200 active:scale-95 transition-all flex items-center justify-center shrink-0 cursor-pointer"
                  title={isTrayFullscreen ? "Collapse or shrink editor" : "Collapse editor"}
                  aria-label="Collapse editor"
                >
                  <ChevronDown className="h-5 w-5 shrink-0" />
                </button>

                {/* Center drag indicator handle */}
                <div className="flex flex-col items-center justify-center flex-1 mx-2 pointer-events-none">
                  <div className="w-10 h-1.5 bg-slate-300 rounded-full mb-1" />
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                    Resume Editor
                  </span>
                </div>

                {/* Fullscreen / Partial toggle button */}
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200 active:scale-95 transition-all flex items-center justify-center shrink-0 cursor-pointer"
                  title={isTrayFullscreen ? "Shrink to partial height" : "Expand to fullscreen"}
                  aria-label={isTrayFullscreen ? "Shrink to partial height" : "Expand to fullscreen"}
                >
                  {isTrayFullscreen ? <Minimize2 className="h-4 w-4 shrink-0" /> : <Maximize2 className="h-4 w-4 shrink-0" />}
                </button>
              </div>

              {/* Editor Content inside bottom sheet */}
              {renderEditorContent()}
            </div>
          </>
        )}

        {/* --- Desktop Drawer Toggle Buttons --- */}
        {!isMobile && !isEditorExpanded && (
          <button
            onClick={() => setIsEditorExpanded(true)}
            className="fixed left-0 top-1/2 -translate-y-1/2 z-30 bg-blue-600 text-white rounded-r-lg px-2 py-4 shadow-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-300 ease-in-out cursor-pointer"
            aria-label="Show Editor"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}
        {!isMobile && isEditorExpanded && (
          <button
            onClick={() => setIsEditorExpanded(false)}
            className="fixed top-1/2 -translate-y-1/2 z-30 bg-blue-600 text-white rounded-l-lg px-2 py-4 shadow-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-300 ease-in-out left-full md:left-[500px] -translate-x-full cursor-pointer"
            aria-label="Hide Editor"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        )}

        {/* --- Error message banner --- */}
        {errorMessage && (
          <div className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-red-500 text-white px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-in flex items-center gap-3">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{errorMessage}</span>
          </div>
        )}

        {/* --- Success toast message --- */}
        {toastMessage && (
          <div className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-6 py-3.5 rounded-xl shadow-2xl z-50 animate-fade-in flex items-center gap-3 max-w-md border border-slate-800">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-sm font-medium leading-relaxed">{toastMessage}</span>
          </div>
        )}

      </div>

      {/* --- Logo Upload / Select Choice Dialog --- */}
      {showLogoSelectionModal && createPortal(
        <div className="fixed top-0 left-0 w-screen h-screen z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm border border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">Select Institute Logo</h3>
            <div className="space-y-3">
              <button
                onClick={selectDefaultLogo}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg font-semibold transition-colors border border-blue-200"
              >
                NITT Logo
              </button>
              <div className="relative">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200" /></div>
                <div className="relative flex justify-center text-sm"><span className="px-2 bg-white text-gray-500">Or</span></div>
              </div>
              <button
                onClick={triggerLogoUpload}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-white text-gray-700 hover:bg-gray-50 rounded-lg font-semibold transition-colors border border-gray-300"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Select Logo
              </button>
            </div>
            <button onClick={() => setShowLogoSelectionModal(false)} className="mt-6 w-full text-center text-gray-400 hover:text-gray-600 text-sm font-medium">Cancel</button>
          </div>
        </div>,
        document.body
      )}

      {/* --- Restore Draft Modal --- */}
      {showRestoreModal && createPortal(
        <div className="fixed top-0 left-0 w-screen h-screen z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-slate-100">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-cerulean/10 text-cerulean rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-slate-900">Restore Autosaved Draft?</h3>
            </div>

            <p className="text-slate-600 text-sm mb-6 leading-relaxed">
              We found a previously saved draft for the <strong className="text-slate-800">{selectedTemplate === 'on-campus' ? 'OnCampus' : selectedTemplate === 'modern-creative' ? 'Modern Creative' : 'Corporate Minimal'}</strong> layout. Would you like to restore it and continue editing, or start fresh with default sample data?
            </p>

            <div className="flex gap-3">
              <button
                onClick={handleStartFresh}
                className="flex-1 px-4 py-3 bg-dimgrey hover:bg-dimgrey/90 text-white rounded-lg font-bold text-sm shadow-md transition-all hover:shadow-lg flex items-center justify-center gap-2"
              >
                Start Fresh
              </button>
              <button
                onClick={handleRestoreDraft}
                className="flex-1 px-4 py-3 bg-cerulean hover:bg-cerulean/90 text-white rounded-lg font-bold text-sm shadow-md transition-all hover:shadow-lg flex items-center justify-center gap-2"
              >
                Restore Draft
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* --- Android paper size acknowledgment prompt --- */}
      {showAndroidPrompt && createPortal(
        <div className="fixed top-0 left-0 w-screen h-screen z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm border border-slate-100">
            <h3 className="text-xl font-bold text-slate-900 mb-4 text-center">
              {selectedTemplate === "modern-creative"
                ? `${(PAPER_LAYOUTS[selectedPaperLayout] || PAPER_LAYOUTS.a4).name} Paper Size Settings`
                : "A4 Paper Size Settings"}
            </h3>
            <p className="text-slate-600 text-sm mb-6 leading-relaxed text-center">
              {selectedTemplate === "modern-creative" ? (
                (PAPER_LAYOUTS[selectedPaperLayout] || PAPER_LAYOUTS.a4).id === "letter" ? (
                  <>
                    Android print service defaults to <strong>"Letter"</strong>. Please confirm the paper size is set to <strong>"Letter"</strong> in the Android print settings.
                  </>
                ) : (
                  <>
                    Please ensure you change the paper size from <strong>"Letter"</strong> to <strong>"{(PAPER_LAYOUTS[selectedPaperLayout] || PAPER_LAYOUTS.a4).androidLabel}"</strong> in the Android print service layout settings.
                  </>
                )
              ) : (
                <>
                  Please ensure you change the paper size from <strong>"Letter"</strong> to <strong>"ISO A4"</strong> in the Android print service layout settings as per T&P instructions.
                </>
              )}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowAndroidPrompt(false)}
                className="flex-1 px-4 py-3 bg-dimgrey hover:bg-dimgrey/90 text-white rounded-lg font-bold text-sm shadow-md transition-all flex items-center justify-center"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowAndroidPrompt(false);
                  const previewEl = resumePreviewRef.current?.getHtmlForPdf();
                  const pages = previewEl ? previewEl.querySelectorAll(".resume-page-container") : [];
                  if (pages.length > 2) {
                    setPageCount(pages.length);
                    setShowPageCountPrompt(true);
                  } else {
                    triggerPrint();
                  }
                }}
                className="flex-1 px-4 py-3 bg-cerulean hover:bg-cerulean/90 text-white rounded-lg font-bold text-sm shadow-md transition-all flex items-center justify-center whitespace-nowrap"
              >
                I Understand
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* --- Page count warning modal --- */}
      {showPageCountPrompt && createPortal(
        <div className="fixed top-0 left-0 w-screen h-screen z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm border border-slate-100">
            <h3 className="text-xl font-bold text-slate-900 mb-4 text-center">Resume Page Limit</h3>
            <p className="text-slate-600 text-sm mb-4 leading-relaxed text-center">
              Your resume exceeds 2 pages (currently rendering <strong>{pageCount} pages</strong>). It is highly recommended to keep your resume under 2 pages as per T&P instructions.
            </p>
            <div className="mb-6 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 leading-relaxed">
              <strong className="font-bold text-amber-800 uppercase tracking-wide">Tip:</strong> Try reducing the <strong>Line Spacing</strong> slider in the editor to fit your content within 2 pages.
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowPageCountPrompt(false)}
                className="flex-1 px-4 py-3 bg-dimgrey hover:bg-dimgrey/90 text-white rounded-lg font-bold text-sm shadow-md transition-all flex items-center justify-center whitespace-nowrap"
              >
                Go Back
              </button>
              <button
                onClick={() => {
                  setShowPageCountPrompt(false);
                  triggerPrint();
                }}
                className="flex-1 px-4 py-3 bg-cerulean hover:bg-cerulean/90 text-white rounded-lg font-bold text-sm shadow-md transition-all flex items-center justify-center whitespace-nowrap"
              >
                Proceed Anyway
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default BuilderPage;
