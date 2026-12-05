import { Backpack, BookOpen, ScrollText, Send, User, Users, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DiabloHudOverlay, type ActiveDrawerTab } from './components/DiabloHudOverlay.tsx';
import { GrimoirePanel } from './components/GrimoirePanel.tsx';
import { HeroPanel } from './components/HeroPanel.tsx';
import { InventoryPanel } from './components/InventoryPanel.tsx';
import { LobbyView } from './components/LobbyView.tsx';
import { MobileHudOverlay } from './components/MobileHudOverlay.tsx';
import { NpcExchangeModal } from './components/NpcExchangeModal.tsx';
import { OptionsModal } from './components/OptionsModal.tsx';
import { QuestsGuildPanel } from './components/QuestsGuildPanel.tsx';
import { QuickbarAssignModal } from './components/QuickbarAssignModal.tsx';
import { SaveSlotsModal } from './components/SaveSlotsModal.tsx';
import { TutorialModal } from './components/TutorialModal.tsx';
import { VoiceChatOverlay } from './components/VoiceChatOverlay.tsx';
import { VoiceTestModal } from './components/VoiceTestModal.tsx';
import { WorldMapModal } from './components/WorldMapModal.tsx';
import { signInWithGoogle, signOutFirebase, subscribeAuthState } from './firebase.ts';
import { type AudioElement, retroAudio } from './game/audio.ts';
import { FogOfWarManager } from './game/fogOfWar.ts';
import {
  type GraphicsSettings,
  loadGraphicsSettings,
  saveGraphicsSettings,
} from './game/graphicsSettings.ts';
import {
  type TouchUiPreference,
  loadTouchUiPreference,
  resolveIsMobileUi,
  saveTouchUiPreference,
} from './game/uiModeSettings.ts';
import { VoiceChatRtcManager, type VoiceChatUiState } from './game/voiceChatRtc.ts';
import { type AmbientZoneKey, type FootstepSurface, soundEngine } from './game/soundEngine.ts';
import { InputManager } from './game/input.ts';
import {
  type ConnectionStatus,
  OnlineClient,
  getSavedServerUrl,
} from './game/onlineClient.ts';
import {
  SAVE_SLOT_IDS,
  SAVE_SLOT_LABELS,
  buildSaveRecordFromSnapshot,
  deleteCloudSlot,
  deleteLocalSaveSlot,
  getMostRecentSaveSlot,
  loadCloudSaveSlots,
  loadLocalSaveSlots,
  mergeSaveSlots,
  saveCloudSlot,
  writeLocalSaveSlot,
} from './game/saveSystem.ts';
import {
  type CameraViewMode,
  type CrosshairTargetInfo,
  ThreePixelWorldRenderer,
  drawMinimapOverlay,
} from './game/threeRenderer.ts';
import {
  VoiceIncantationCaster,
  type VoiceDialect,
  type VoiceEngineMode,
  type VoiceStatusState,
} from './game/voiceCaster.ts';
import {
  type RecommendedDestination,
  getRecommendedDestination,
} from './shared/progression.ts';
import { getSkillById } from './shared/skills.ts';
import { getNpcById } from './shared/npcs.ts';
import { RpgSimulation, getNearbyNpc } from './shared/rpgEngine.ts';
import type {
  ChatMessage,
  GameMode,
  GameSnapshot,
  HeroClassId,
  ItemSlot,
  PotionKind,
  QuickbarSlotEntry,
  RoomSummary,
  SaveSlotId,
  SavedGameRecord,
  StatUpgradeKey,
  VoicePeerInfo,
} from './shared/types.ts';
import {
  SAFE_CITIES,
  TILE_BRIDGE,
  TILE_FROST,
  TILE_GRASS,
  TILE_SHOP,
  TILE_SIZE,
  TOWN_SPAWN_TX,
  TOWN_SPAWN_TY,
  createWorldMap,
  getDetailedBiomeAt,
  getSafeCityAt,
  getZoneInfo,
} from './shared/worldMap.ts';

type AppScreen = 'TITLE_MENU' | 'PLAYING';

const MINIMAP_W = 136;
const MINIMAP_H = 102;
const WORLD_MAP = createWorldMap().map;

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');

  // Player configuration
  const [p1Name, setP1Name] = useState('Alden');
  const [p1Class, setP1Class] = useState<HeroClassId>('knight');
  const [p2Name, setP2Name] = useState('Lyra');
  const [p2Class, setP2Class] = useState<HeroClassId>('mage');

  // Online lobby state
  const [roomName, setRoomName] = useState('Expedición RPG con amigos');
  const [joinCode, setJoinCode] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [wsStatus, setWsStatus] = useState<ConnectionStatus>('disconnected');
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState<string>(() => getSavedServerUrl());
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [activeRoomName, setActiveRoomName] = useState<string>('');
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Active game UI state
  const [hudSnapshot, setHudSnapshot] = useState<GameSnapshot | null>(null);
  const [activeSheetSlot, setActiveSheetSlot] = useState<number>(0);
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawerTab>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [audioVolume, setAudioVolume] = useState(() => soundEngine.volume);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showWorldMap, setShowWorldMap] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [showVoiceTest, setShowVoiceTest] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [quickbarMenuSlot, setQuickbarMenuSlot] = useState<number | null>(null);
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(() =>
    loadGraphicsSettings()
  );
  const [uiPreference, setUiPreference] = useState<TouchUiPreference>(() =>
    loadTouchUiPreference()
  );
  const isMobileUi = resolveIsMobileUi(uiPreference);
  const [voiceChatState, setVoiceChatState] = useState<VoiceChatUiState>({
    active: false,
    micReady: false,
    micError: null,
    muted: false,
    deafened: false,
    peers: [],
  });
  const [fpsDisplay, setFpsDisplay] = useState(60);

  // Save Slots & Cloud Sync state
  const [saveSlots, setSaveSlots] = useState<Record<SaveSlotId, SavedGameRecord | null>>(() =>
    loadLocalSaveSlots()
  );
  const [cloudUser, setCloudUser] = useState<{
    uid: string;
    email: string | null;
    displayName: string | null;
  } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [selectedOnlineSaveSlotId, setSelectedOnlineSaveSlotId] = useState<SaveSlotId | null>(null);
  const [worldLoadState, setWorldLoadState] = useState<{
    active: boolean;
    pct: number;
    label: string;
  }>({ active: false, pct: 100, label: '' });
  const [regionAlert, setRegionAlert] = useState<{
    kind: 'warning' | 'unlock';
    text: string;
  } | null>(null);
  const [viewMode, setViewMode] = useState<CameraViewMode>(() => {
    try {
      return window.localStorage.getItem('rpg_con_amigos_view_mode') === 'third'
        ? 'third'
        : 'first';
    } catch {
      return 'first';
    }
  });
  const [crosshairTarget, setCrosshairTarget] = useState<CrosshairTargetInfo | null>(null);
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceStatusState>({
    supported: true,
    engine: 'live',
    liveConnected: false,
    deviceId: '',
    listening: false,
    audioStarted: false,
    soundDetected: false,
    speechDetected: false,
    micLevel: 0,
    liveTranscript: '',
    interimTranscript: '',
    transcriptHistory: [],
    lastErrorCode: null,
    error: null,
    dialect: 'auto',
    resolvedLang: 'es-MX',
    progressBySkill: {},
  });

  // Mutable refs for 60fps loop
  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeRendererRef = useRef<ThreePixelWorldRenderer | null>(null);
  const rightDragRef = useRef({ active: false, moved: false, lastX: 0, lastY: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<RpgSimulation | null>(null);
  const onlineSnapshotRef = useRef<GameSnapshot | null>(null);
  const localIdsRef = useRef<string[]>([]);
  const inputRef = useRef<InputManager>(new InputManager());
  const onlineClientRef = useRef<OnlineClient | null>(null);
  const voiceCasterRef = useRef<VoiceIncantationCaster | null>(null);
  const modeRef = useRef<GameMode>('solo');
  const viewModeRef = useRef<CameraViewMode>(viewMode);
  const activeNpcIdRef = useRef<string | null>(null);
  const voiceListeningRef = useRef<boolean>(false);
  const activeSheetSlotRef = useRef<number>(0);
  const graphicsSettingsRef = useRef<GraphicsSettings>(graphicsSettings);
  const isMobileUiRef = useRef<boolean>(isMobileUi);
  const voiceChatRef = useRef<VoiceChatRtcManager | null>(null);
  const rtcPeersBufferRef = useRef<VoicePeerInfo[]>([]);
  const seenEffectIdsRef = useRef<Set<string>>(new Set());
  const playTimeSecRef = useRef<number>(0);
  const cloudUserRef = useRef(cloudUser);
  const saveToastTimerRef = useRef<number | null>(null);
  const regionAlertTimerRef = useRef<number | null>(null);
  const fogRef = useRef<FogOfWarManager | null>(null);
  const lastCrosshairKeyRef = useRef<string>('');
  const onlineRoomReqPendingRef = useRef<boolean>(false);
  const lastOnlineAudioSnapRef = useRef<GameSnapshot | null>(null);
  const lastOnlineHudSnapRef = useRef<GameSnapshot | null>(null);
  const lastOnlineInputAtRef = useRef<number>(0);
  const lastOnlineInputSigRef = useRef<string>('');
  const cachedAimRef = useRef<{ ts: number; x: number; y: number; aim: { x: number; y: number; z: number } | null }>({
    ts: 0,
    x: 0,
    y: 0,
    aim: null,
  });
  const voiceCallbacksRef = useRef<{
    onIncantDone: (skillId: string) => void;
    onSpellNameSpoken: (skillId: string) => void;
  }>({
    onIncantDone: () => {},
    onSpellNameSpoken: () => {},
  });

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    graphicsSettingsRef.current = graphicsSettings;
  }, [graphicsSettings]);

  useEffect(() => {
    isMobileUiRef.current = isMobileUi;
    inputRef.current.mouseDownLeft = false;
    inputRef.current.mouseDownRight = false;
    rightDragRef.current.active = false;
    inputRef.current.resetTouchInputs();
    if (isMobileUi && typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, [isMobileUi]);

  const handleChangeGraphicsSettings = useCallback((next: GraphicsSettings) => {
    setGraphicsSettings(next);
    graphicsSettingsRef.current = next;
    saveGraphicsSettings(next);
    threeRendererRef.current?.applyGraphicsSettings(next);
    simRef.current?.setWildEnemyPreset(next.preset);
  }, []);

  const handleChangeUiPreference = useCallback((pref: TouchUiPreference) => {
    setUiPreference(pref);
    saveTouchUiPreference(pref);
  }, []);

  useEffect(() => {
    cloudUserRef.current = cloudUser;
  }, [cloudUser]);

  const triggerSaveToast = useCallback((msg: string) => {
    setSaveToast(msg);
    if (saveToastTimerRef.current !== null) {
      window.clearTimeout(saveToastTimerRef.current);
    }
    saveToastTimerRef.current = window.setTimeout(() => {
      setSaveToast(null);
      saveToastTimerRef.current = null;
    }, 2600);
  }, []);

  const getFogManager = useCallback(() => {
    if (!fogRef.current) {
      fogRef.current = new FogOfWarManager();
    }
    return fogRef.current;
  }, []);

  const triggerRegionAlert = useCallback((kind: 'warning' | 'unlock', text: string) => {
    setRegionAlert({ kind, text });
    if (regionAlertTimerRef.current !== null) {
      window.clearTimeout(regionAlertTimerRef.current);
    }
    regionAlertTimerRef.current = window.setTimeout(() => {
      setRegionAlert(null);
      regionAlertTimerRef.current = null;
    }, 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (saveToastTimerRef.current !== null) {
        window.clearTimeout(saveToastTimerRef.current);
      }
      if (regionAlertTimerRef.current !== null) {
        window.clearTimeout(regionAlertTimerRef.current);
      }
    };
  }, []);

  // Auto-unlock Web Audio Context & mobile WebRTC <audio> elements on first user pointer, touch, or keyboard interaction
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
      voiceChatRef.current?.resumeRemoteAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Subscribe to Firebase Auth & merge cloud saves when verified user connects
  useEffect(() => {
    const unsub = subscribeAuthState(async (user) => {
      if (!user || !user.emailVerified) {
        setCloudUser(null);
        setSaveSlots(loadLocalSaveSlots());
        return;
      }
      setCloudUser({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
      });
      setCloudBusy(true);
      setCloudError(null);
      try {
        const cloud = await loadCloudSaveSlots(user.uid);
        setSaveSlots(mergeSaveSlots(loadLocalSaveSlots(), cloud));
      } catch {
        setCloudError('No se pudo cargar el guardado en la nube.');
      } finally {
        setCloudBusy(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    viewModeRef.current = viewMode;
    threeRendererRef.current?.setViewMode(viewMode);
    try {
      window.localStorage.setItem('rpg_con_amigos_view_mode', viewMode);
    } catch {
      // ignore storage error
    }
  }, [viewMode]);

  useEffect(() => {
    activeSheetSlotRef.current = activeSheetSlot;
  }, [activeSheetSlot]);

  useEffect(() => {
    activeNpcIdRef.current = activeNpcId;
  }, [activeNpcId]);

  useEffect(() => {
    voiceListeningRef.current = voiceState.listening;
  }, [voiceState.listening]);

  // Initialize VoiceIncantationCaster once
  useEffect(() => {
    const caster = new VoiceIncantationCaster(
      (skillId) => voiceCallbacksRef.current.onIncantDone(skillId),
      (skillId) => voiceCallbacksRef.current.onSpellNameSpoken(skillId),
      (st) => setVoiceState(st)
    );
    voiceCasterRef.current = caster;
    setVoiceState(caster.getState());
    return () => {
      caster.stop();
    };
  }, []);

  // Initialize WebRTC Discord-Style Voice Chat Manager once
  useEffect(() => {
    const rtc = new VoiceChatRtcManager(
      (targetPlayerId, signal) => {
        onlineClientRef.current?.send({
          type: 'rtc:signal',
          targetPlayerId,
          signal,
        });
      },
      (muted, deafened) => {
        onlineClientRef.current?.send({
          type: 'rtc:voice_state',
          muted,
          deafened,
        });
      },
      (st) => setVoiceChatState(st)
    );
    voiceChatRef.current = rtc;
    return () => {
      rtc.stopRoomVoice();
    };
  }, []);

  // Connect WebSocket when user switches to Online tab
  useEffect(() => {
    if (!onlineClientRef.current) {
      onlineClientRef.current = new OnlineClient(
        (msg) => {
          if (msg.type === 'room:list_result') {
            setRooms(msg.rooms);
          } else if (msg.type === 'room:error') {
            onlineRoomReqPendingRef.current = false;
            setOnlineError(msg.message);
          } else if (msg.type === 'room:expired') {
            onlineRoomReqPendingRef.current = false;
            onlineClientRef.current?.clearActiveRoomSession();
            voiceCasterRef.current?.stop();
            voiceChatRef.current?.stopRoomVoice();
            rtcPeersBufferRef.current = [];
            onlineSnapshotRef.current = null;
            lastOnlineAudioSnapRef.current = null;
            lastOnlineHudSnapRef.current = null;
            setActiveRoomCode(null);
            setOnlineError(msg.message);
            setActiveDrawer(null);
            setShowWorldMap(false);
            setActiveNpcId(null);
            setScreen('TITLE_MENU');
          } else if (msg.type === 'room:joined') {
            onlineRoomReqPendingRef.current = false;
            setOnlineError(null);
            setActiveRoomCode(msg.code);
            setActiveRoomName(msg.roomName);
            setChat(msg.chat);
            localIdsRef.current = [msg.playerId];
            onlineSnapshotRef.current = msg.snapshot;
            lastOnlineAudioSnapRef.current = null;
            lastOnlineHudSnapRef.current = msg.snapshot;
            setHudSnapshot(msg.snapshot);
            const me = msg.snapshot.players.find((p) => p.id === msg.playerId);
            if (me) {
              onlineClientRef.current?.setActiveRoomSession({
                code: msg.code,
                playerName: me.name,
                classId: me.classId,
                savedHero: me,
              });
            }
            const fog = getFogManager();
            fog.loadForScope(`online_${msg.code}`);
            if (me) {
              threeRendererRef.current?.snapCameraTo(me.x, me.y);
              if (!me.activeDungeonId) {
                fog.revealAtSimPos(me.x, me.y);
              }
            }
            setActiveDrawer(null);
            void voiceChatRef.current?.startRoomVoice(msg.playerId, rtcPeersBufferRef.current);
            if (!msg.rejoined) {
              try {
                if (!window.localStorage.getItem('rpg_con_amigos_tutorial_seen')) {
                  setShowTutorial(true);
                }
              } catch {
                // ignore storage error
              }
            }
            setScreen('PLAYING');
          } else if (msg.type === 'state:snapshot') {
            const prevSnap = onlineSnapshotRef.current;
            let nextSnap = msg.snapshot;
            if (prevSnap && (msg.chestsOmitted || msg.selfStaticOmitted)) {
              const myId = localIdsRef.current[0];
              const prevMe = prevSnap.players.find((pl) => pl.id === myId);
              nextSnap = {
                ...nextSnap,
                openedChests: msg.chestsOmitted ? prevSnap.openedChests : nextSnap.openedChests,
                players:
                  msg.selfStaticOmitted && prevMe
                    ? nextSnap.players.map((pl) =>
                        pl.id === myId
                          ? {
                              ...pl,
                              learnedSkills: prevMe.learnedSkills,
                              completedQuestIds: prevMe.completedQuestIds,
                              discoveredWaystones: prevMe.discoveredWaystones,
                            }
                          : pl
                      )
                    : nextSnap.players,
              };
            }
            onlineSnapshotRef.current = nextSnap;
          } else if (msg.type === 'chat:message') {
            setChat((prev) => [...prev.slice(-49), msg.message]);
          } else if (msg.type === 'rtc:peers') {
            rtcPeersBufferRef.current = msg.peers;
            voiceChatRef.current?.syncPeers(msg.peers);
          } else if (msg.type === 'rtc:signal') {
            void voiceChatRef.current?.handleSignal(msg.fromPlayerId, msg.signal);
          }
        },
        (status) => {
          if (status === 'disconnected') {
            onlineRoomReqPendingRef.current = false;
          }
          setWsStatus(status);
        }
      );
    }

    if (mode === 'online') {
      onlineClientRef.current.connect();
    } else if (screen === 'TITLE_MENU') {
      onlineClientRef.current.disconnect();
    }
  }, [mode, screen]);

  useEffect(() => {
    return () => {
      onlineClientRef.current?.disconnect();
    };
  }, []);

  // Adaptive ~16 Hz active / 4.5 Hz idle multiplayer input sync (independent of rAF FPS)
  useEffect(() => {
    if (screen !== 'PLAYING' || mode !== 'online') return;
    const intervalId = window.setInterval(() => {
      const snap = onlineSnapshotRef.current;
      const world3d = threeRendererRef.current;
      const client = onlineClientRef.current;
      if (!snap || !world3d || !client) return;
      const myId = localIdsRef.current[0];
      const me = snap.players.find((p) => p.id === myId);
      if (!me) return;

      const now = performance.now();
      const cache = cachedAimRef.current;
      const fpsAim =
        cache.aim &&
        now - cache.ts < 42 &&
        Math.abs(cache.x - me.x) < 2 &&
        Math.abs(cache.y - me.y) < 2
          ? cache.aim
          : world3d.getFirstPersonAimWorld(me.x, me.y);

      const inputPayload = inputRef.current.getPlayer1Input(
        'online',
        world3d.yaw,
        me.x,
        me.y,
        fpsAim,
        world3d.getCameraRayDir()
      );
      const sig = `${inputPayload.moveX.toFixed(2)},${inputPayload.moveY.toFixed(2)},${inputPayload.aimX.toFixed(2)},${inputPayload.aimY.toFixed(2)},${inputPayload.basic ? 1 : 0},${inputPayload.blocking ? 1 : 0},${inputPayload.jump ? 1 : 0},${inputPayload.interact ? 1 : 0},${inputPayload.castSkillId ?? ''}`;
      const isIdle =
        inputPayload.moveX === 0 &&
        inputPayload.moveY === 0 &&
        !inputPayload.basic &&
        !inputPayload.blocking &&
        !inputPayload.jump &&
        !inputPayload.interact &&
        !inputPayload.castSkillId &&
        !inputPayload.potionHp &&
        !inputPayload.potionMp &&
        !inputPayload.potionEnergy &&
        !inputPayload.potionSmart;

      if (
        isIdle &&
        sig === lastOnlineInputSigRef.current &&
        now - lastOnlineInputAtRef.current < 220
      ) {
        return;
      }

      lastOnlineInputSigRef.current = sig;
      lastOnlineInputAtRef.current = now;
      client.send({ type: 'player:input', input: inputPayload });
    }, 62);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [screen, mode]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // First-Person Pointer Lock & raw mouse look listener
  useEffect(() => {
    const onGlobalMouseMove = (e: MouseEvent) => {
      const world3d = threeRendererRef.current;
      if (!world3d) return;
      if (document.pointerLockElement === world3d.renderer.domElement) {
        world3d.rotateCamera(-e.movementX * 0.0026, -e.movementY * 0.0022);
      }
    };
    window.addEventListener('mousemove', onGlobalMouseMove);
    return () => {
      window.removeEventListener('mousemove', onGlobalMouseMove);
    };
  }, []);

  // Automatically release pointer lock when opening drawers/modals or returning to lobby
  useEffect(() => {
    if (
      screen !== 'PLAYING' ||
      showOptions ||
      showVoiceTest ||
      showWorldMap ||
      showTutorial ||
      showSaveModal ||
      quickbarMenuSlot !== null ||
      activeNpcId ||
      activeDrawer
    ) {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }, [
    screen,
    showOptions,
    showVoiceTest,
    showWorldMap,
    showTutorial,
    showSaveModal,
    quickbarMenuSlot,
    activeNpcId,
    activeDrawer,
  ]);

  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const closeAllModals = () => {
      setShowOptions(false);
      setShowVoiceTest(false);
      setShowWorldMap(false);
      setShowTutorial(false);
      setShowSaveModal(false);
      setQuickbarMenuSlot(null);
      setActiveNpcId(null);
      setActiveDrawer(null);
    };

    const toggleDrawerExclusive = (tab: Exclude<ActiveDrawerTab, null>) => {
      setShowWorldMap(false);
      setShowOptions(false);
      setShowVoiceTest(false);
      setShowTutorial(false);
      setShowSaveModal(false);
      setQuickbarMenuSlot(null);
      setActiveNpcId(null);
      setActiveDrawer((cur) => (cur === tab ? null : tab));
    };

    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Escape') {
        if (
          showOptions ||
          showVoiceTest ||
          showWorldMap ||
          showTutorial ||
          showSaveModal ||
          quickbarMenuSlot !== null ||
          activeNpcId ||
          activeDrawer
        ) {
          closeAllModals();
        } else {
          const snap =
            modeRef.current === 'online' ? onlineSnapshotRef.current : simRef.current?.snapshot;
          const locals = snap?.players.filter((p) => localIdsRef.current.includes(p.id)) ?? [];
          const hero = locals[activeSheetSlotRef.current] ?? locals[0];
          if (hero?.activeChannel) {
            if (modeRef.current === 'online') {
              onlineClientRef.current?.send({ type: 'player:stop_channel' });
            } else if (simRef.current) {
              simRef.current.stopChannel(hero.id, 'Canalización detenida');
              setHudSnapshot({ ...simRef.current.snapshot });
            }
          } else if (hero?.pendingCast) {
            if (modeRef.current === 'online') {
              onlineClientRef.current?.send({ type: 'player:cancel_cast' });
            } else if (simRef.current) {
              simRef.current.cancelCast(hero.id);
              setHudSnapshot({ ...simRef.current.snapshot });
            }
          } else {
            closeAllModals();
            setShowOptions(true);
          }
        }
      } else if (
        e.code === 'Digit1' ||
        e.code === 'Digit2' ||
        e.code === 'Digit3' ||
        e.code === 'Digit4' ||
        e.code === 'Digit5' ||
        e.code === 'Digit6' ||
        e.code === 'Digit7' ||
        e.code === 'Digit8' ||
        e.code === 'Digit9'
      ) {
        // Trigger voice start directly inside a real user keyboard gesture so Chrome prompts/activates cleanly
        const slotIdx = Number(e.code.replace('Digit', '')) - 1;
        const snap =
          modeRef.current === 'online' ? onlineSnapshotRef.current : simRef.current?.snapshot;
        const locals = snap?.players.filter((p) => localIdsRef.current.includes(p.id)) ?? [];
        const hero = locals[0];
        if (hero?.quickbar?.[slotIdx]?.kind === 'skill') {
          const vc = voiceCasterRef.current;
          if (vc && !vc.isListening() && vc.canAutoStart()) {
            void vc.start();
          }
        }
      } else if (e.code === 'KeyM' && modeRef.current !== 'local') {
        const nextMap = !showWorldMap;
        closeAllModals();
        setShowWorldMap(nextMap);
      } else if (e.code === 'KeyH') {
        const nextSlot = quickbarMenuSlot !== null ? null : 0;
        closeAllModals();
        setQuickbarMenuSlot(nextSlot);
      } else if (e.code === 'KeyK' && modeRef.current !== 'local') {
        toggleDrawerExclusive('grimoire');
      } else if (e.code === 'KeyJ') {
        toggleDrawerExclusive('quests');
      } else if (e.code === 'KeyB') {
        toggleDrawerExclusive('hero');
      } else if (e.code === 'KeyI' && modeRef.current !== 'local') {
        toggleDrawerExclusive('inventory');
      } else if (e.code === 'KeyC' && modeRef.current === 'online') {
        toggleDrawerExclusive('online');
      } else if (e.code === 'KeyT') {
        setViewMode((cur) => (cur === 'first' ? 'third' : 'first'));
      } else if (e.code === 'KeyG') {
        const snap =
          modeRef.current === 'online' ? onlineSnapshotRef.current : simRef.current?.snapshot;
        const locals = snap?.players.filter((p) => localIdsRef.current.includes(p.id)) ?? [];
        const hero = locals[activeSheetSlotRef.current] ?? locals[0];
        if (hero) {
          const npc = getNearbyNpc(hero);
          if (npc) {
            const nextNpc = activeNpcId === npc.id ? null : npc.id;
            closeAllModals();
            setActiveNpcId(nextNpc);
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    screen,
    showOptions,
    showVoiceTest,
    showWorldMap,
    showTutorial,
    showSaveModal,
    quickbarMenuSlot,
    activeNpcId,
    activeDrawer,
  ]);

  const triggerAudioFromEffects = useCallback((snap: GameSnapshot) => {
    const seen = seenEffectIdsRef.current;
    if (seen.size > 300) seen.clear();
    for (const fx of snap.effects) {
      if (seen.has(fx.id)) continue;
      seen.add(fx.id);
      if (fx.kind === 'block') {
        soundEngine.playShieldBlock(Boolean(fx.text?.includes('PESADO')));
      } else if (fx.kind === 'shield_break' || fx.kind === 'weapon_break') {
        soundEngine.playGearBreak();
      } else if (fx.kind === 'resist') {
        soundEngine.playResisted();
      } else if (fx.kind === 'absorb') {
        soundEngine.playAbsorb();
      } else if (fx.kind === 'weak_crit') {
        soundEngine.playWeakCrit();
      } else if (
        fx.kind === 'slash' ||
        fx.kind === 'nova' ||
        fx.kind === 'meteor_impact' ||
        fx.kind === 'lightning'
      ) {
        soundEngine.playHit();
      } else if (fx.kind === 'level_up') {
        if (fx.text?.includes('COFRE DEL JEFE')) {
          soundEngine.playChestUnlock();
        } else {
          soundEngine.playLevelUp();
        }
      } else if (fx.kind === 'border_warning') {
        soundEngine.playChestLocked();
        triggerRegionAlert('warning', fx.text || 'Zona Peligrosa: nivel insuficiente.');
      } else if (fx.kind === 'region_unlock') {
        soundEngine.playLevelUp();
        triggerRegionAlert('unlock', fx.text || '¡Nueva Región Desbloqueada!');
      } else if (fx.kind === 'hit_text' && fx.text?.includes('Derrota al Jefe de la mazmorra')) {
        soundEngine.playChestLocked();
      } else if (fx.kind === 'hit_text' && fx.text?.includes('¡CRÍT')) {
        soundEngine.playCrit();
      } else if (fx.kind === 'hit_text' && fx.text?.includes('Oro')) {
        soundEngine.playCoins();
      } else if (
        fx.kind === 'hit_text' &&
        (fx.text?.startsWith('+') ||
          fx.text?.startsWith('Equipado:') ||
          fx.text?.startsWith('Mochila (') ||
          fx.text?.startsWith('Tomo ('))
      ) {
        soundEngine.playPickup();
      }
    }
  }, [triggerRegionAlert]);

  // Keep VoiceCaster context synced with inspected local player
  useEffect(() => {
    if (!hudSnapshot || !voiceCasterRef.current) return;
    const localPlayers = hudSnapshot.players.filter((p) => localIdsRef.current.includes(p.id));
    const inspected = localPlayers[activeSheetSlot] ?? localPlayers[0];
    if (inspected) {
      voiceCasterRef.current.updatePlayerContext(
        inspected.classId,
        inspected.skillMastery,
        inspected.pendingCast
      );
    }
  }, [hudSnapshot, activeSheetSlot]);

  // Main First-Person 3D game loop while PLAYING
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const mountEl = threeMountRef.current;
    if (!mountEl) return;

    const initialSnap =
      modeRef.current === 'online' ? onlineSnapshotRef.current : simRef.current?.snapshot;
    const initialHero =
      initialSnap?.players.find((p) => localIdsRef.current.includes(p.id)) ??
      initialSnap?.players[0];
    const startX = initialHero?.x ?? TOWN_SPAWN_TX * TILE_SIZE + TILE_SIZE / 2;
    const startY = initialHero?.y ?? TOWN_SPAWN_TY * TILE_SIZE + TILE_SIZE / 2;

    const world3d = new ThreePixelWorldRenderer(
      mountEl,
      WORLD_MAP,
      startX,
      startY,
      graphicsSettingsRef.current
    );
    world3d.setViewMode(viewModeRef.current);
    threeRendererRef.current = world3d;
    setFlashlightOn(world3d.flashlightEnabled);

    let disposed = false;
    let frameId = 0;

    setWorldLoadState({ active: true, pct: 0, label: 'Iniciando mundo…' });
    const cancelStarterChunks = world3d.initStartingChunksAsync(startX, startY, (pct, label) => {
      if (disposed) return;
      setWorldLoadState({ active: pct < 100, pct, label });
    });

    const input = inputRef.current;
    input.attach();

    const onResize = () => world3d.resize();
    window.addEventListener('resize', onResize);

    let lastTime = performance.now();
    let hudSyncAcc = 0;
    let minimapAcc = 0.08;
    let fpsSyncAcc = 0;
    let footstepAcc = 0;
    let prevPrimaryBasicCd = initialHero?.basicCooldown ?? 0;
    let prevPrimaryRespawn = initialHero?.respawnTimer ?? 0;

    const scheduleNext = (cb: () => void) => {
      if (disposed) return;
      frameId = requestAnimationFrame(cb);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      playTimeSecRef.current += dt;
      hudSyncAcc += dt;
      fpsSyncAcc += dt;

      if (input.consumeFlashlightToggle()) {
        setFlashlightOn(world3d.toggleFlashlight());
      }

      const dYaw = input.getCameraOrbitDelta(dt);
      const padLook = input.getGamepadLookDelta(dt);
      if (dYaw !== 0 || padLook.dYaw !== 0 || padLook.dPitch !== 0) {
        world3d.rotateCamera(dYaw + padLook.dYaw, padLook.dPitch);
      }

      const padActions = input.consumeGamepadActions();
      if (padActions.toggleHero) {
        setShowWorldMap(false);
        setShowOptions(false);
        setShowVoiceTest(false);
        setShowTutorial(false);
        setQuickbarMenuSlot(null);
        setActiveNpcId(null);
        setActiveDrawer((cur) => (cur === 'hero' ? null : 'hero'));
      }
      if (padActions.toggleSkills) {
        setShowWorldMap(false);
        setShowOptions(false);
        setShowVoiceTest(false);
        setShowTutorial(false);
        setQuickbarMenuSlot(null);
        setActiveNpcId(null);
        setActiveDrawer((cur) => (cur === 'grimoire' ? null : 'grimoire'));
      }
      if (padActions.toggleMap && modeRef.current !== 'local') {
        setActiveDrawer(null);
        setShowOptions(false);
        setShowVoiceTest(false);
        setShowTutorial(false);
        setQuickbarMenuSlot(null);
        setActiveNpcId(null);
        setShowWorldMap((v) => !v);
      }
      if (padActions.toggleVoice) {
        const vc = voiceCasterRef.current;
        if (vc) {
          if (vc.isListening()) vc.stop();
          else void vc.start();
        }
      }

      const currentMode = modeRef.current;
      let activeSnap: GameSnapshot | null = null;

      if (currentMode !== 'online' && simRef.current) {
        const sim = simRef.current;
        const p1 = sim.snapshot.players[0];
        const fpsAim = p1 ? world3d.getFirstPersonAimWorld(p1.x, p1.y) : null;

        if (p1) {
          const p1SlotIdx = input.consumeQuickSlotPress(0) ?? padActions.quickSlot;
          if (p1SlotIdx !== null) {
            const entry = p1.quickbar?.[p1SlotIdx] ?? null;
            if (entry?.kind === 'skill') {
              if (sim.selectSkill(p1.id, entry.skillId)) {
                const sk = getSkillById(entry.skillId);
                retroAudio.playCastStart((sk?.effectProfile.element ?? 'arcane') as AudioElement);
                const vc = voiceCasterRef.current;
                if (vc && !vc.isListening() && vc.canAutoStart()) vc.start();
              }
            } else if (entry?.kind === 'potion') {
              if (sim.usePotion(p1.id, entry.potionKind)) {
                retroAudio.playPotion();
              }
            }
          }
        }

        if (localIdsRef.current[0] && p1) {
          sim.setInput(
            localIdsRef.current[0],
            input.getPlayer1Input(
              currentMode,
              world3d.yaw,
              p1.x,
              p1.y,
              fpsAim,
              world3d.getCameraRayDir()
            )
          );
        }
        const p2 = sim.snapshot.players[1];
        if (currentMode === 'local' && localIdsRef.current[1] && p2) {
          const p2SlotIdx = input.consumeQuickSlotPress(1);
          if (p2SlotIdx !== null) {
            const entry = p2.quickbar?.[p2SlotIdx] ?? null;
            if (entry?.kind === 'skill') {
              if (sim.selectSkill(p2.id, entry.skillId)) {
                retroAudio.playPickup();
                const vc = voiceCasterRef.current;
                if (vc && !vc.isListening() && vc.canAutoStart()) vc.start();
              }
            } else if (entry?.kind === 'potion') {
              if (sim.usePotion(p2.id, entry.potionKind)) {
                retroAudio.playPickup();
              }
            }
          }
          sim.setInput(localIdsRef.current[1], input.getPlayer2Input(world3d.yaw));
        }

        sim.step(dt);
        triggerAudioFromEffects(sim.snapshot);

        const primaryAfter = sim.snapshot.players[0];
        if (primaryAfter) {
          if (prevPrimaryRespawn > 0 && primaryAfter.respawnTimer <= 0) {
            world3d.snapCameraTo(primaryAfter.x, primaryAfter.y);
          }
          prevPrimaryRespawn = primaryAfter.respawnTimer;
        }

        const renderAim =
          primaryAfter &&
          p1 &&
          Math.hypot(primaryAfter.x - p1.x, primaryAfter.y - p1.y) < 3
            ? fpsAim
            : primaryAfter
            ? world3d.getFirstPersonAimWorld(primaryAfter.x, primaryAfter.y)
            : fpsAim;
        world3d.render(
          dt,
          sim.snapshot,
          localIdsRef.current,
          renderAim,
          activeNpcIdRef.current,
          voiceListeningRef.current
        );
        activeSnap = sim.snapshot;

        if (hudSyncAcc >= 0.11) {
          hudSyncAcc = 0;
          const nextCross = world3d.getCrosshairTarget(sim.snapshot, localIdsRef.current[0]);
          const nextKey = nextCross
            ? `${nextCross.kind}:${nextCross.id}:${nextCross.hp ?? ''}:${Math.round(nextCross.distanceTiles * 2)}`
            : '';
          if (nextKey !== lastCrosshairKeyRef.current) {
            lastCrosshairKeyRef.current = nextKey;
            setCrosshairTarget(nextCross);
          }
          setHudSnapshot({ ...sim.snapshot, players: sim.snapshot.players.map((p) => ({ ...p })) });
          if (fpsSyncAcc >= 0.36) {
            fpsSyncAcc = 0;
            if (graphicsSettingsRef.current.showFps) {
              setFpsDisplay(world3d.getFps());
            }
          }
        }
      } else if (currentMode === 'online' && onlineSnapshotRef.current) {
        const snap = onlineSnapshotRef.current;
        const myId = localIdsRef.current[0];
        const me = snap.players.find((p) => p.id === myId);
        const fpsAim = me ? world3d.getFirstPersonAimWorld(me.x, me.y) : null;
        if (me && fpsAim) {
          cachedAimRef.current = { ts: now, x: me.x, y: me.y, aim: fpsAim };
        }

        if (me) {
          if (prevPrimaryRespawn > 0 && me.respawnTimer <= 0) {
            world3d.snapCameraTo(me.x, me.y);
          }
          prevPrimaryRespawn = me.respawnTimer;

          const slotIdx = input.consumeQuickSlotPress(0) ?? padActions.quickSlot;
          if (slotIdx !== null) {
            const entry = me.quickbar?.[slotIdx] ?? null;
            if (entry?.kind === 'skill') {
              onlineClientRef.current?.send({
                type: 'player:select_skill',
                skillId: entry.skillId,
              });
              const sk = getSkillById(entry.skillId);
              retroAudio.playCastStart((sk?.effectProfile.element ?? 'arcane') as AudioElement);
              const vc = voiceCasterRef.current;
              if (vc && !vc.isListening() && vc.canAutoStart()) vc.start();
            } else if (entry?.kind === 'potion') {
              onlineClientRef.current?.send({
                type: 'player:use_potion',
                kind: entry.potionKind,
              });
              retroAudio.playPotion();
            }
          }
        }

        if (snap !== lastOnlineAudioSnapRef.current) {
          lastOnlineAudioSnapRef.current = snap;
          triggerAudioFromEffects(snap);
        }
        world3d.render(
          dt,
          snap,
          localIdsRef.current,
          fpsAim,
          activeNpcIdRef.current,
          voiceListeningRef.current
        );
        activeSnap = snap;

        if (hudSyncAcc >= 0.11) {
          hudSyncAcc = 0;
          const nextCross = world3d.getCrosshairTarget(snap, myId);
          const nextKey = nextCross
            ? `${nextCross.kind}:${nextCross.id}:${nextCross.hp ?? ''}:${Math.round(nextCross.distanceTiles * 2)}`
            : '';
          if (nextKey !== lastCrosshairKeyRef.current) {
            lastCrosshairKeyRef.current = nextKey;
            setCrosshairTarget(nextCross);
          }
          if (snap !== lastOnlineHudSnapRef.current) {
            lastOnlineHudSnapRef.current = snap;
            setHudSnapshot(snap);
          }
          if (fpsSyncAcc >= 0.36) {
            fpsSyncAcc = 0;
            if (graphicsSettingsRef.current.showFps) {
              setFpsDisplay(world3d.getFps());
            }
          }
        }
      }

      if (activeSnap) {
        const primary =
          activeSnap.players.find((p) => p.id === localIdsRef.current[0]) ?? activeSnap.players[0];
        if (primary) {
          // Basic swing whoosh
          if (primary.basicCooldown > prevPrimaryBasicCd + 0.08) {
            soundEngine.playBasicSwing(primary.classId);
          }
          prevPrimaryBasicCd = primary.basicCooldown;

          // Rising cast hum while reciting voice incantation
          if (primary.pendingCast?.phase === 'reciting') {
            const sk = getSkillById(primary.pendingCast.skillId);
            soundEngine.updateCastHum(true, (sk?.effectProfile.element ?? 'arcane') as AudioElement);
          } else {
            soundEngine.updateCastHum(false);
          }

          // Terrain-aware footsteps
          const speed = Math.hypot(primary.vx, primary.vy);
          const ptx = Math.max(0, Math.min(WORLD_MAP.width - 1, Math.floor(primary.x / TILE_SIZE)));
          const pty = Math.max(0, Math.min(WORLD_MAP.height - 1, Math.floor(primary.y / TILE_SIZE)));

          if (speed > 18 && (primary.z ?? 0) <= 2 && primary.respawnTimer <= 0) {
            footstepAcc += dt;
            if (footstepAcc >= 0.35) {
              footstepAcc = 0;
              let surface: FootstepSurface = 'stone';
              if (!primary.activeDungeonId) {
                const tile = WORLD_MAP.tiles[pty * WORLD_MAP.width + ptx];
                if (tile === TILE_BRIDGE || tile === TILE_SHOP) surface = 'wood';
                else if (tile === TILE_FROST) surface = 'snow';
                else if (tile === TILE_GRASS) surface = 'grass';
                else surface = 'stone';
              }
              soundEngine.playFootstep(surface);
            }
          } else {
            footstepAcc = 0.24;
          }

          // Reveal Fog of War progressively in overworld
          if (!primary.activeDungeonId) {
            getFogManager().revealAtSimPos(primary.x, primary.y);
          }

          // Continuous Zone Ambience crossfade
          let zoneKey: AmbientZoneKey = 'forest';
          if (primary.activeDungeonId) {
            zoneKey = 'dungeon';
          } else if (getSafeCityAt(ptx, pty)) {
            zoneKey = 'village';
          } else {
            const dBiome = getDetailedBiomeAt(ptx, pty);
            zoneKey =
              dBiome === 'volcanic' || dBiome === 'abyss'
                ? 'volcanic'
                : dBiome === 'tundra'
                ? 'tundra'
                : dBiome === 'canyon' || dBiome === 'crystals'
                ? 'ruins'
                : 'forest';
          }
          soundEngine.updateAmbience(dt, zoneKey);
        }
      }

      minimapAcc += dt;
      if (minimapAcc >= 0.14 && activeSnap && minimapCanvasRef.current) {
        minimapAcc = 0;
        const mctx = minimapCanvasRef.current.getContext('2d');
        if (mctx) {
          const lead =
            activeSnap.players.find((p) => localIdsRef.current.includes(p.id)) ??
            activeSnap.players[0];
          const recDest = lead
            ? getRecommendedDestination(lead, Boolean(activeSnap.demonKingDefeated))
            : null;
          drawMinimapOverlay(
            mctx,
            MINIMAP_W,
            MINIMAP_H,
            WORLD_MAP,
            activeSnap,
            localIdsRef.current,
            world3d.yaw,
            fogRef.current,
            recDest
          );
        }
      }

      scheduleNext(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelStarterChunks();
      fogRef.current?.flush();
      setWorldLoadState({ active: false, pct: 100, label: '' });
      soundEngine.stopAmbience();
      soundEngine.stopCastHum();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      if (document.pointerLockElement === world3d.renderer.domElement) {
        document.exitPointerLock?.();
      }
      input.detach();
      world3d.dispose();
      threeRendererRef.current = null;
    };
  }, [screen, triggerAudioFromEffects, getFogManager]);

  const handleSaveToSlot = useCallback(
    async (slotId: SaveSlotId, customTitle?: string, silent = false) => {
      const snap =
        modeRef.current === 'online' ? onlineSnapshotRef.current : simRef.current?.snapshot;
      if (!snap) return;
      const record = buildSaveRecordFromSnapshot(
        slotId,
        snap,
        localIdsRef.current,
        modeRef.current,
        playTimeSecRef.current,
        customTitle
      );
      if (!record) return;
      const cu = cloudUserRef.current;
      const nextRecord: SavedGameRecord = {
        ...record,
        source: cu ? 'both' : 'local',
      };
      writeLocalSaveSlot(nextRecord);
      getFogManager().saveSlotSnapshot(slotId);
      setSaveSlots((prev) => ({ ...prev, [slotId]: nextRecord }));

      if (cu) {
        setCloudError(null);
        try {
          await saveCloudSlot(cu.uid, nextRecord);
        } catch {
          setCloudError('Guardado local OK, pero falló la subida a la nube.');
        }
      }
      triggerSaveToast(silent ? 'Auto-guardado' : `Guardado en ${SAVE_SLOT_LABELS[slotId]}`);
    },
    [triggerSaveToast, getFogManager]
  );

  // Auto-save every 45 seconds while playing
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      void handleSaveToSlot('autosave', undefined, true);
    }, 45000);
    return () => window.clearInterval(timer);
  }, [screen, handleSaveToSlot]);

  const handleSignInGoogle = useCallback(async () => {
    setCloudBusy(true);
    setCloudError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setCloudError('No se pudo iniciar sesión con Google. Permite ventanas emergentes.');
      }
    } finally {
      setCloudBusy(false);
    }
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    setCloudBusy(true);
    try {
      await signOutFirebase();
    } finally {
      setCloudBusy(false);
    }
  }, []);

  const handleSyncCloud = useCallback(async () => {
    const cu = cloudUserRef.current;
    if (!cu) return;
    setCloudBusy(true);
    setCloudError(null);
    try {
      const local = loadLocalSaveSlots();
      const cloud = await loadCloudSaveSlots(cu.uid);
      for (const id of SAVE_SLOT_IDS) {
        const loc = local[id];
        const cld = cloud[id];
        if (loc && (!cld || loc.updatedAtMs > cld.updatedAtMs + 2000)) {
          await saveCloudSlot(cu.uid, loc);
        }
      }
      const refreshedCloud = await loadCloudSaveSlots(cu.uid);
      setSaveSlots(mergeSaveSlots(loadLocalSaveSlots(), refreshedCloud));
      triggerSaveToast('Nube sincronizada');
    } catch {
      setCloudError('Error al sincronizar con la nube.');
    } finally {
      setCloudBusy(false);
    }
  }, [triggerSaveToast]);

  const handleDeleteSlot = useCallback(async (slotId: SaveSlotId) => {
    deleteLocalSaveSlot(slotId);
    getFogManager().deleteSlotSnapshot(slotId);
    setSaveSlots((prev) => ({ ...prev, [slotId]: null }));
    setSelectedOnlineSaveSlotId((cur) => (cur === slotId ? null : cur));
    const cu = cloudUserRef.current;
    if (cu) {
      try {
        await deleteCloudSlot(cu.uid, slotId);
      } catch {
        setCloudError('No se pudo eliminar el guardado de la nube.');
      }
    }
  }, [getFogManager]);

  const handleLoadSavedGame = useCallback(
    (record: SavedGameRecord) => {
      if (!record.players || record.players.length === 0) return;
      voiceCasterRef.current?.stop();
      if (modeRef.current === 'online') {
        onlineClientRef.current?.clearActiveRoomSession();
        onlineClientRef.current?.send({ type: 'room:leave' });
        onlineClientRef.current?.send({ type: 'room:list' });
      }
      const targetMode: GameMode =
        record.mode === 'local' && record.players.length >= 2 ? 'local' : 'solo';
      const sim = new RpgSimulation(targetMode);
      sim.setWildEnemyPreset(graphicsSettingsRef.current.preset);
      sim.restoreWorldState(record.worldState);
      const ids: string[] = [];
      record.players.slice(0, targetMode === 'local' ? 2 : 1).forEach((sp, idx) => {
        const id = idx === 0 ? 'local_p1' : 'local_p2';
        sim.addSavedPlayer(id, sp, true);
        ids.push(id);
      });
      const p1 = sim.snapshot.players[0];
      const fog = getFogManager();
      fog.loadSlotSnapshot(record.slotId, `slot_${record.slotId}`);
      if (p1) {
        setP1Name(p1.name);
        setP1Class(p1.classId);
        threeRendererRef.current?.snapCameraTo(p1.x, p1.y);
        if (!p1.activeDungeonId) {
          fog.revealAtSimPos(p1.x, p1.y);
        }
      }
      const p2 = sim.snapshot.players[1];
      if (p2) {
        setP2Name(p2.name);
        setP2Class(p2.classId);
      }
      simRef.current = sim;
      onlineSnapshotRef.current = null;
      localIdsRef.current = ids;
      playTimeSecRef.current = record.playTimeSec || 0;
      seenEffectIdsRef.current.clear();
      setActiveRoomCode(null);
      setMode(targetMode);
      setActiveSheetSlot(0);
      setActiveDrawer(null);
      setShowWorldMap(false);
      setShowOptions(false);
      setShowVoiceTest(false);
      setShowSaveModal(false);
      setQuickbarMenuSlot(null);
      setActiveNpcId(null);
      setHudSnapshot({ ...sim.snapshot });
      setScreen('PLAYING');
      triggerSaveToast(`Cargado: ${record.title}`);
    },
    [triggerSaveToast, getFogManager]
  );

  const handleQuickContinue = useCallback(() => {
    const latest = getMostRecentSaveSlot(saveSlots);
    if (latest) {
      handleLoadSavedGame(latest);
    }
  }, [saveSlots, handleLoadSavedGame]);

  const handleUseForOnline = useCallback(
    (record: SavedGameRecord) => {
      setSelectedOnlineSaveSlotId(record.slotId);
      setP1Name(record.heroName);
      setP1Class(record.classId);
      setMode('online');
      setShowSaveModal(false);
      triggerSaveToast(`Héroe p/ Online: ${record.heroName}`);
    },
    [triggerSaveToast]
  );

  const handleStartLocalOrSolo = () => {
    const sim = new RpgSimulation(mode);
    sim.setWildEnemyPreset(graphicsSettingsRef.current.preset);
    const id1 = 'local_p1';
    sim.addPlayer(id1, p1Name.trim() || 'Héroe 1', p1Class);
    const ids = [id1];
    if (mode === 'local') {
      const id2 = 'local_p2';
      sim.addPlayer(id2, p2Name.trim() || 'Héroe 2', p2Class);
      ids.push(id2);
    }
    simRef.current = sim;
    localIdsRef.current = ids;
    getFogManager().resetToStarter(`${mode}_session`);
    playTimeSecRef.current = 0;
    seenEffectIdsRef.current.clear();
    setShowWorldMap(false);
    setShowSaveModal(false);
    setActiveSheetSlot(0);
    setActiveDrawer(null);
    setHudSnapshot(sim.snapshot);
    try {
      if (!window.localStorage.getItem('rpg_con_amigos_tutorial_seen')) {
        setShowTutorial(true);
      }
    } catch {
      // ignore storage error
    }
    setScreen('PLAYING');
  };

  const handleCreateOnlineRoom = () => {
    if (onlineRoomReqPendingRef.current) return;
    onlineRoomReqPendingRef.current = true;
    window.setTimeout(() => {
      onlineRoomReqPendingRef.current = false;
    }, 3500);
    setOnlineError(null);
    const chosenSave = selectedOnlineSaveSlotId ? saveSlots[selectedOnlineSaveSlotId] : null;
    playTimeSecRef.current = chosenSave?.playTimeSec ?? 0;
    const client = onlineClientRef.current;
    client?.send({
      type: 'room:create',
      roomName: roomName.trim() || 'Sala RPG con amigos',
      playerName: p1Name.trim() || 'Héroe',
      classId: p1Class,
      maxPlayers,
      savedHero: chosenSave?.players[0],
      sessionToken: client.getSessionToken(),
    });
  };

  const handleJoinOnlineRoom = (code: string) => {
    if (onlineRoomReqPendingRef.current) return;
    onlineRoomReqPendingRef.current = true;
    window.setTimeout(() => {
      onlineRoomReqPendingRef.current = false;
    }, 3500);
    setOnlineError(null);
    const chosenSave = selectedOnlineSaveSlotId ? saveSlots[selectedOnlineSaveSlotId] : null;
    playTimeSecRef.current = chosenSave?.playTimeSec ?? 0;
    const client = onlineClientRef.current;
    client?.send({
      type: 'room:join',
      code: code.toUpperCase(),
      playerName: p1Name.trim() || 'Héroe',
      classId: p1Class,
      savedHero: chosenSave?.players[0],
      sessionToken: client.getSessionToken(),
    });
  };

  const handleLeaveGame = () => {
    void handleSaveToSlot('autosave', undefined, true);
    fogRef.current?.flush();
    voiceCasterRef.current?.stop();
    voiceChatRef.current?.stopRoomVoice();
    rtcPeersBufferRef.current = [];
    onlineClientRef.current?.clearActiveRoomSession();
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'room:leave' });
      onlineClientRef.current?.send({ type: 'room:list' });
    }
    simRef.current = null;
    onlineSnapshotRef.current = null;
    lastOnlineAudioSnapRef.current = null;
    lastOnlineHudSnapRef.current = null;
    setActiveRoomCode(null);
    setShowWorldMap(false);
    setShowSaveModal(false);
    setActiveNpcId(null);
    setActiveDrawer(null);
    setRegionAlert(null);
    setScreen('TITLE_MENU');
  };

  const handleUpgradeStat = (playerId: string, stat: StatUpgradeKey) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:upgrade_stat', stat });
    } else if (simRef.current) {
      simRef.current.upgradeStat(playerId, stat);
      setHudSnapshot({ ...simRef.current.snapshot });
    }
  };

  const handleTeleportWaystone = (playerId: string, waystoneId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:teleport_waystone', waystoneId });
    } else if (simRef.current) {
      if (simRef.current.teleportToWaystone(playerId, waystoneId)) {
        const moved = simRef.current.snapshot.players.find((p) => p.id === playerId);
        if (moved && playerId === localIdsRef.current[0]) {
          threeRendererRef.current?.snapCameraTo(moved.x, moved.y);
        }
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleBuyShop = (
    playerId: string,
    kind:
      | 'hp_potion'
      | 'mp_potion'
      | 'energy_potion'
      | 'escape_potion'
      | 'weapon'
      | 'armor'
      | 'ring'
  ) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:buy_shop', kind });
      retroAudio.playPickup();
    } else if (simRef.current) {
      if (simRef.current.buyFromTownShop(playerId, kind)) {
        retroAudio.playPickup();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleUsePotion = (playerId: string, kind: PotionKind) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:use_potion', kind });
      retroAudio.playPotion();
    } else if (simRef.current) {
      if (simRef.current.usePotion(playerId, kind)) {
        retroAudio.playPotion();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleSetQuickbarSlot = (
    playerId: string,
    slotIndex: number,
    entry: QuickbarSlotEntry | null
  ) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:set_quickbar_slot', slotIndex, entry });
      retroAudio.playPickup();
    } else if (simRef.current) {
      if (simRef.current.setQuickbarSlot(playerId, slotIndex, entry)) {
        retroAudio.playPickup();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleRegisterGuild = (playerId: string, npcId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:register_guild', npcId });
      retroAudio.playLevelUp();
    } else if (simRef.current) {
      if (simRef.current.registerGuild(playerId, npcId)) {
        retroAudio.playLevelUp();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleCraftRecipe = (playerId: string, npcId: string, recipeId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:craft_recipe', npcId, recipeId });
      soundEngine.playCraft();
    } else if (simRef.current) {
      if (simRef.current.craftRecipe(playerId, npcId, recipeId)) {
        soundEngine.playCraft();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleRest = (playerId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:rest' });
      retroAudio.playLevelUp();
      void handleSaveToSlot('autosave', undefined, true);
    } else if (simRef.current) {
      if (simRef.current.restInSafeCity(playerId)) {
        retroAudio.playLevelUp();
        setHudSnapshot({ ...simRef.current.snapshot });
        void handleSaveToSlot('autosave', undefined, true);
      }
    }
  };

  const handleEquipInventory = (playerId: string, itemId: string, targetSlot?: ItemSlot) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:equip_inventory', itemId, targetSlot });
      retroAudio.playEquip();
    } else if (simRef.current) {
      if (simRef.current.equipInventoryItem(playerId, itemId, targetSlot)) {
        retroAudio.playEquip();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleMoveInventoryItem = (
    playerId: string,
    itemId: string,
    targetX: number,
    targetY: number
  ) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({
        type: 'player:move_inventory_item',
        itemId,
        targetX,
        targetY,
      });
      retroAudio.playPickup();
    } else if (simRef.current) {
      if (simRef.current.moveInventoryItem(playerId, itemId, targetX, targetY)) {
        retroAudio.playPickup();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleUnequipSlot = (
    playerId: string,
    slot: ItemSlot,
    targetX?: number,
    targetY?: number
  ) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({
        type: 'player:unequip_slot',
        slot,
        targetX,
        targetY,
      });
      retroAudio.playEquip();
    } else if (simRef.current) {
      if (simRef.current.unequipInventorySlot(playerId, slot, targetX, targetY)) {
        retroAudio.playEquip();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleUseInventoryPotion = (playerId: string, itemId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:use_inventory_potion', itemId });
      retroAudio.playPotion();
    } else if (simRef.current) {
      if (simRef.current.useInventoryPotion(playerId, itemId)) {
        retroAudio.playPotion();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleSellInventory = (playerId: string, itemId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:sell_inventory', itemId });
      soundEngine.playPickup();
    } else if (simRef.current) {
      if (simRef.current.sellInventoryItem(playerId, itemId)) {
        soundEngine.playPickup();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleDropInventory = (playerId: string, itemId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:drop_inventory', itemId });
      retroAudio.playPickup();
    } else if (simRef.current) {
      if (simRef.current.dropInventoryItem(playerId, itemId)) {
        retroAudio.playPickup();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleEnchantEquipped = (playerId: string, slot: ItemSlot) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:enchant_equipped', slot });
      soundEngine.playCraft();
    } else if (simRef.current) {
      if (simRef.current.enchantEquippedItem(playerId, slot)) {
        soundEngine.playCraft();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleRepairItem = (
    playerId: string,
    npcId: string,
    target: { kind: 'equipped'; slot: ItemSlot } | { kind: 'inventory'; itemId: string }
  ) => {
    const repairRef =
      target.kind === 'equipped' ? { slot: target.slot } : { itemId: target.itemId };
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:repair_item', npcId, ...repairRef });
      soundEngine.playRepair();
    } else if (simRef.current) {
      if (simRef.current.repairItem(playerId, npcId, repairRef)) {
        soundEngine.playRepair();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleRepairAll = (playerId: string, npcId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:repair_all', npcId });
      soundEngine.playRepair();
    } else if (simRef.current) {
      if (simRef.current.repairAllEquipment(playerId, npcId)) {
        soundEngine.playRepair();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleBuyNpcItem = (playerId: string, npcId: string, itemIndex: number) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:buy_npc_item', npcId, itemIndex });
      soundEngine.playCoins();
    } else if (simRef.current) {
      if (simRef.current.buyNpcGearItem(playerId, npcId, itemIndex)) {
        soundEngine.playCoins();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleAcceptQuest = (playerId: string, npcId: string, questId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:npc_accept_quest', npcId, questId });
    } else if (simRef.current) {
      if (simRef.current.acceptNpcQuest(playerId, npcId, questId)) {
        retroAudio.playPickup();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleCompleteQuest = (playerId: string, npcId: string, questId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:npc_complete_quest', npcId, questId });
    } else if (simRef.current) {
      if (simRef.current.completeNpcQuest(playerId, npcId, questId)) {
        retroAudio.playLevelUp();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleBuyNpcSkill = (playerId: string, npcId: string, skillId: string) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:npc_buy_skill', npcId, skillId });
    } else if (simRef.current) {
      if (simRef.current.buyNpcSkill(playerId, npcId, skillId)) {
        retroAudio.playLevelUp();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleExchangeCurrency = (
    playerId: string,
    direction: 'gold_to_ether' | 'ether_to_gold',
    amount: number
  ) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'player:exchange_currency', direction, amount });
    } else if (simRef.current) {
      if (simRef.current.exchangeCurrency(playerId, direction, amount)) {
        retroAudio.playPickup();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleTradePlayer = (fromId: string, targetId: string, etherCoins: number) => {
    if (mode === 'online') {
      onlineClientRef.current?.send({
        type: 'player:trade_player',
        targetPlayerId: targetId,
        etherCoins,
      });
    } else if (simRef.current) {
      if (simRef.current.tradeEtherToPlayer(fromId, targetId, etherCoins)) {
        retroAudio.playPickup();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  };

  const handleSelectSkill = useCallback((playerId: string, skillId: string) => {
    const vc = voiceCasterRef.current;
    if (vc && !vc.isListening() && vc.canAutoStart()) {
      vc.start();
    }
    const sk = getSkillById(skillId);
    const el = (sk?.effectProfile.element ?? 'arcane') as AudioElement;
    if (modeRef.current === 'online') {
      onlineClientRef.current?.send({ type: 'player:select_skill', skillId });
      retroAudio.playCastStart(el);
    } else if (simRef.current) {
      if (simRef.current.selectSkill(playerId, skillId)) {
        retroAudio.playCastStart(el);
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  }, []);

  const handleCancelCast = useCallback((playerId: string) => {
    if (modeRef.current === 'online') {
      onlineClientRef.current?.send({ type: 'player:cancel_cast' });
    } else if (simRef.current) {
      if (simRef.current.cancelCast(playerId)) {
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  }, []);

  const handleStopChannel = useCallback((playerId: string) => {
    if (modeRef.current === 'online') {
      onlineClientRef.current?.send({ type: 'player:stop_channel' });
    } else if (simRef.current) {
      if (simRef.current.stopChannel(playerId, 'Canalización detenida')) {
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  }, []);

  const handleCompleteIncantation = useCallback((playerId: string, skillId: string) => {
    if (modeRef.current === 'online') {
      onlineClientRef.current?.send({ type: 'player:complete_incantation', skillId });
      retroAudio.playCastReady();
    } else if (simRef.current) {
      if (simRef.current.completeIncantation(playerId, skillId)) {
        retroAudio.playCastReady();
        setHudSnapshot({ ...simRef.current.snapshot });
      }
    }
  }, []);

  const handleLaunchSpell = useCallback(
    (playerId: string, skillId: string, tx: number, ty: number, tz?: number) => {
      const sk = getSkillById(skillId);
      const kind = sk?.effectProfile.kind;
      const el = (sk?.effectProfile.element ?? 'arcane') as AudioElement;
      if (modeRef.current === 'online') {
        onlineClientRef.current?.send({
          type: 'player:launch_spell',
          skillId,
          targetX: tx,
          targetY: ty,
          targetZ: tz,
        });
        retroAudio.playSkillLaunch(kind, el);
      } else if (simRef.current) {
        if (simRef.current.launchReadySpell(playerId, skillId, tx, ty, tz)) {
          retroAudio.playSkillLaunch(kind, el);
          setHudSnapshot({ ...simRef.current.snapshot });
        }
      }
    },
    []
  );

  useEffect(() => {
    voiceCallbacksRef.current = {
      onIncantDone: (skillId) => {
        const snap =
          modeRef.current === 'online' ? onlineSnapshotRef.current : simRef.current?.snapshot;
        const locals = snap?.players.filter((p) => localIdsRef.current.includes(p.id)) ?? [];
        const hero = locals[activeSheetSlotRef.current] ?? locals[0];
        if (hero) {
          handleCompleteIncantation(hero.id, skillId);
        }
      },
      onSpellNameSpoken: (skillId) => {
        const snap =
          modeRef.current === 'online' ? onlineSnapshotRef.current : simRef.current?.snapshot;
        const locals = snap?.players.filter((p) => localIdsRef.current.includes(p.id)) ?? [];
        const hero = locals[activeSheetSlotRef.current] ?? locals[0];
        if (!hero) return;
        const isP2 = modeRef.current === 'local' && activeSheetSlotRef.current === 1;
        const aimPt =
          !isP2 && threeRendererRef.current
            ? threeRendererRef.current.getFirstPersonAimWorld(hero.x, hero.y)
            : null;
        const tx = aimPt ? aimPt.x : hero.x + hero.facingX * 140;
        const ty = aimPt ? aimPt.y : hero.y + hero.facingY * 140;
        const tz = aimPt ? aimPt.z : 26;
        handleLaunchSpell(hero.id, skillId, tx, ty, tz);
      },
    };
  }, [handleCompleteIncantation, handleLaunchSpell]);

  const handleToggleVoice = () => {
    if (!voiceCasterRef.current) return;
    if (voiceState.listening) {
      voiceCasterRef.current.stop();
    } else {
      void voiceCasterRef.current.start();
    }
  };

  const handleRestartVoice = () => {
    void voiceCasterRef.current?.restart();
  };

  const handleClearVoiceHistory = () => {
    voiceCasterRef.current?.clearTranscriptHistory();
  };

  const handleChangeVoiceDialect = useCallback((dialect: VoiceDialect) => {
    voiceCasterRef.current?.setDialect(dialect);
  }, []);

  const handleChangeVoiceEngine = useCallback((engine: VoiceEngineMode) => {
    void voiceCasterRef.current?.setEngine(engine);
  }, []);

  const handleChangeVoiceDeviceId = useCallback((deviceId: string) => {
    void voiceCasterRef.current?.setDeviceId(deviceId);
  }, []);

  const handleResetWorld = () => {
    if (mode === 'online') {
      onlineClientRef.current?.send({ type: 'room:reset_world' });
    } else if (simRef.current) {
      simRef.current.resetWorld();
      getFogManager().resetToStarter(getFogManager().getScopeKey());
      threeRendererRef.current?.snapCameraTo(
        TOWN_SPAWN_TX * TILE_SIZE + TILE_SIZE / 2,
        TOWN_SPAWN_TY * TILE_SIZE + TILE_SIZE / 2
      );
      setHudSnapshot({ ...simRef.current.snapshot });
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    onlineClientRef.current?.send({ type: 'chat:send', text });
    setChatInput('');
  };

  const handleCopyCode = () => {
    if (!activeRoomCode) return;
    navigator.clipboard?.writeText(activeRoomCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const toggleAudio = () => {
    const next = !audioEnabled;
    soundEngine.setEnabled(next);
    setAudioEnabled(next);
  };

  const handleChangeAudioVolume = useCallback((vol: number) => {
    soundEngine.setVolume(vol);
    setAudioVolume(soundEngine.volume);
  }, []);

  const handleToggleViewMode = useCallback(() => {
    setViewMode((cur) => (cur === 'first' ? 'third' : 'first'));
  }, []);

  const toggleFullscreen = () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      stageRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleChangeServerUrl = useCallback((url: string) => {
    const clean = url.trim();
    setServerUrl(clean);
    setOnlineError(null);
    onlineClientRef.current?.setServerUrl(clean);
  }, []);

  const handleCloseTutorial = useCallback(() => {
    setShowTutorial(false);
    try {
      window.localStorage.setItem('rpg_con_amigos_tutorial_seen', '1');
    } catch {
      // ignore storage error
    }
  }, []);

  const latestSave = getMostRecentSaveSlot(saveSlots);
  const saveCount = SAVE_SLOT_IDS.filter((id) => Boolean(saveSlots[id])).length;
  const selectedOnlineHero = selectedOnlineSaveSlotId
    ? saveSlots[selectedOnlineSaveSlotId]
    : null;

  if (screen === 'TITLE_MENU') {
    return (
      <div className="min-h-screen bg-[#0d1117] text-[#e6edf3]">
        <LobbyView
          mode={mode}
          setMode={setMode}
          p1Name={p1Name}
          setP1Name={setP1Name}
          p1Class={p1Class}
          setP1Class={setP1Class}
          p2Name={p2Name}
          setP2Name={setP2Name}
          p2Class={p2Class}
          setP2Class={setP2Class}
          roomName={roomName}
          setRoomName={setRoomName}
          joinCode={joinCode}
          setJoinCode={setJoinCode}
          maxPlayers={maxPlayers}
          setMaxPlayers={setMaxPlayers}
          rooms={rooms}
          wsStatus={wsStatus}
          onlineError={onlineError}
          serverUrl={serverUrl}
          onChangeServerUrl={handleChangeServerUrl}
          latestSave={latestSave}
          saveCount={saveCount}
          selectedOnlineHero={selectedOnlineHero}
          cloudUser={cloudUser}
          onOpenSaveModal={() => setShowSaveModal(true)}
          onQuickContinue={handleQuickContinue}
          onClearOnlineHero={() => setSelectedOnlineSaveSlotId(null)}
          onStartLocalOrSolo={handleStartLocalOrSolo}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onRefreshRooms={() => onlineClientRef.current?.send({ type: 'room:list' })}
          onOpenOptions={() => setShowOptions(true)}
          onOpenVoiceTest={() => setShowVoiceTest(true)}
          uiPreference={uiPreference}
          onChangeUiPreference={handleChangeUiPreference}
        />
        {showSaveModal && (
          <SaveSlotsModal
            context="lobby"
            slots={saveSlots}
            selectedOnlineHeroSlotId={selectedOnlineSaveSlotId}
            cloudUser={cloudUser}
            cloudBusy={cloudBusy}
            cloudError={cloudError}
            onSignInGoogle={handleSignInGoogle}
            onSignOutGoogle={handleSignOutGoogle}
            onSyncCloud={handleSyncCloud}
            onLoadFromSlot={handleLoadSavedGame}
            onUseForOnline={handleUseForOnline}
            onDeleteSlot={handleDeleteSlot}
            onClose={() => setShowSaveModal(false)}
          />
        )}
        {showOptions && (
          <OptionsModal
            audioEnabled={audioEnabled}
            onToggleAudio={toggleAudio}
            audioVolume={audioVolume}
            onChangeAudioVolume={handleChangeAudioVolume}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            voiceDialect={voiceState.dialect}
            onChangeVoiceDialect={handleChangeVoiceDialect}
            voiceListening={voiceState.listening}
            voiceError={voiceState.error}
            onOpenVoiceTest={() => {
              setShowOptions(false);
              setShowVoiceTest(true);
            }}
            graphicsSettings={graphicsSettings}
            onChangeGraphicsSettings={handleChangeGraphicsSettings}
            uiPreference={uiPreference}
            onChangeUiPreference={handleChangeUiPreference}
            onClose={() => setShowOptions(false)}
          />
        )}
        {showVoiceTest && (
          <VoiceTestModal
            voiceState={voiceState}
            onToggleVoice={handleToggleVoice}
            onRestartVoice={handleRestartVoice}
            onChangeEngine={handleChangeVoiceEngine}
            onChangeDeviceId={handleChangeVoiceDeviceId}
            onChangeDialect={handleChangeVoiceDialect}
            onClearHistory={handleClearVoiceHistory}
            onClose={() => setShowVoiceTest(false)}
          />
        )}
      </div>
    );
  }

  const localPlayers =
    hudSnapshot?.players.filter((p) => localIdsRef.current.includes(p.id)) ?? [];
  const inspectedPlayer = localPlayers[activeSheetSlot] ?? localPlayers[0] ?? null;
  const activeDungeon =
    inspectedPlayer?.activeDungeonId && hudSnapshot
      ? hudSnapshot.dungeons.find((d) => d.id === inspectedPlayer.activeDungeonId) ?? null
      : null;
  const nearbyNpc = inspectedPlayer && !activeDungeon ? getNearbyNpc(inspectedPlayer) : null;
  const activeNpc = activeNpcId ? getNpcById(activeNpcId) ?? null : null;
  const inspectedTx = inspectedPlayer ? Math.floor(inspectedPlayer.x / TILE_SIZE) : 0;
  const inspectedTy = inspectedPlayer ? Math.floor(inspectedPlayer.y / TILE_SIZE) : 0;
  const currentZone = inspectedPlayer
    ? activeDungeon
      ? {
          name: activeDungeon.name,
          levelRange: `Mazmorra · Piso ${activeDungeon.floor}/${activeDungeon.maxFloors}`,
        }
      : getZoneInfo(inspectedTx, inspectedTy)
    : null;
  const safeCityHere =
    inspectedPlayer && !activeDungeon ? getSafeCityAt(inspectedTx, inspectedTy) : null;
  const myDeathBags =
    inspectedPlayer && hudSnapshot
      ? hudSnapshot.deathBags.filter(
          (b) =>
            b.ownerId === inspectedPlayer.id &&
            (b.dungeonId ?? null) === (inspectedPlayer.activeDungeonId ?? null)
        )
      : [];
  const recommendedDest: RecommendedDestination | null = inspectedPlayer
    ? getRecommendedDestination(inspectedPlayer, Boolean(hudSnapshot?.demonKingDefeated))
    : null;

  return (
    <div
      ref={stageRef}
      className={`fixed inset-0 w-screen h-dvh overflow-hidden bg-[#070b11] text-[#e6edf3] select-none touch-none ${
        isMobileUi ? 'cursor-default' : 'cursor-crosshair'
      }`}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!rightDragRef.current.moved) {
          if (inspectedPlayer?.activeChannel) {
            handleStopChannel(inspectedPlayer.id);
          } else if (inspectedPlayer?.pendingCast) {
            handleCancelCast(inspectedPlayer.id);
          }
        }
      }}
      onMouseMove={(e) => {
        if (isMobileUiRef.current) return;
        if (document.pointerLockElement === threeRendererRef.current?.renderer.domElement) {
          return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        inputRef.current.mouseNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        inputRef.current.mouseNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        inputRef.current.mouseActive = true;

        if (rightDragRef.current.active) {
          const dx = e.clientX - rightDragRef.current.lastX;
          const dy = e.clientY - rightDragRef.current.lastY;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
            rightDragRef.current.moved = true;
          }
          rightDragRef.current.lastX = e.clientX;
          rightDragRef.current.lastY = e.clientY;
          threeRendererRef.current?.rotateCamera(-dx * 0.0068, -dy * 0.0052);
        }
      }}
      onMouseDown={(e) => {
        soundEngine.unlock();
        if (isMobileUiRef.current) return;
        if (e.button === 2) {
          inputRef.current.mouseDownRight = true;
          rightDragRef.current = {
            active: true,
            moved: false,
            lastX: e.clientX,
            lastY: e.clientY,
          };
          return;
        }
        if (e.button === 0) {
          const canvasEl = threeRendererRef.current?.renderer.domElement;
          if (
            canvasEl &&
            document.pointerLockElement !== canvasEl &&
            !worldLoadState.active &&
            !showOptions &&
            !showVoiceTest &&
            !showWorldMap &&
            !showTutorial &&
            !showSaveModal &&
            quickbarMenuSlot === null &&
            !activeNpcId &&
            !activeDrawer
          ) {
            canvasEl.requestPointerLock?.();
          }
          inputRef.current.mouseDownLeft = true;
          if (modeRef.current === 'online' && threeRendererRef.current && onlineSnapshotRef.current) {
            const myId = localIdsRef.current[0];
            const me = onlineSnapshotRef.current.players.find((p) => p.id === myId);
            if (me) {
              const fpsAim = threeRendererRef.current.getFirstPersonAimWorld(me.x, me.y);
              onlineClientRef.current?.send({
                type: 'player:input',
                input: inputRef.current.getPlayer1Input(
                  'online',
                  threeRendererRef.current.yaw,
                  me.x,
                  me.y,
                  fpsAim,
                  threeRendererRef.current.getCameraRayDir()
                ),
              });
            }
          }
        }
      }}
      onMouseUp={(e) => {
        if (e.button === 0) inputRef.current.mouseDownLeft = false;
        if (e.button === 2) {
          inputRef.current.mouseDownRight = false;
          rightDragRef.current.active = false;
        }
      }}
      onMouseLeave={() => {
        inputRef.current.mouseDownLeft = false;
        inputRef.current.mouseDownRight = false;
        rightDragRef.current.active = false;
      }}
    >
      {/* Fullscreen Isolated WebGL 3D Viewport */}
      <div ref={threeMountRef} className="w-full h-full" />

      {/* PC Diablo-Style HUD Overlay (Completely hidden in Mobile Mode) */}
      {inspectedPlayer && !isMobileUi && (
        <DiabloHudOverlay
          mode={mode}
          player={inspectedPlayer}
          localPlayers={localPlayers}
          activeSheetSlot={activeSheetSlot}
          onChangeSheetSlot={setActiveSheetSlot}
          totalOnlinePlayers={hudSnapshot?.players.length ?? 0}
          activeRoomName={activeRoomName}
          activeRoomCode={activeRoomCode}
          copiedCode={copiedCode}
          onCopyCode={handleCopyCode}
          currentZone={currentZone}
          activeDungeon={activeDungeon}
          safeCityHere={safeCityHere}
          myDeathBags={myDeathBags}
          crosshairTarget={crosshairTarget}
          nearbyNpc={nearbyNpc}
          voiceState={voiceState}
          flashlightOn={flashlightOn}
          viewMode={viewMode}
          audioEnabled={audioEnabled}
          isFullscreen={isFullscreen}
          activeDrawer={activeDrawer}
          minimapCanvasRef={minimapCanvasRef}
          minimapW={MINIMAP_W}
          minimapH={MINIMAP_H}
          onToggleDrawer={(tab) => {
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setActiveDrawer((cur) => (cur === tab ? null : tab));
          }}
          onOpenWorldMap={() => {
            setActiveDrawer(null);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowWorldMap(true);
          }}
          onOpenOptions={() => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowOptions(true);
          }}
          onToggleVoice={handleToggleVoice}
          onOpenVoiceTest={() => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowVoiceTest(true);
          }}
          onToggleFlashlight={() => {
            if (threeRendererRef.current) {
              setFlashlightOn(threeRendererRef.current.toggleFlashlight());
            }
          }}
          onToggleViewMode={handleToggleViewMode}
          onToggleAudio={toggleAudio}
          onToggleFullscreen={toggleFullscreen}
          onResetWorld={handleResetWorld}
          onLeaveGame={handleLeaveGame}
          onRest={(pid) => handleRest(pid)}
          onOpenNpc={(npcId) => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(npcId);
          }}
          onSelectSkill={handleSelectSkill}
          onCancelCast={handleCancelCast}
          onStopChannel={handleStopChannel}
          onUsePotion={handleUsePotion}
          onOpenQuickbarMenu={(slotIdx) => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setActiveNpcId(null);
            setQuickbarMenuSlot(slotIdx);
          }}
          onAssignQuickbarSlot={handleSetQuickbarSlot}
          onOpenTutorial={() => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowTutorial(true);
          }}
          onOpenSaveMenu={() => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowSaveModal(true);
          }}
          saveToast={saveToast}
          showFps={graphicsSettings.showFps}
          fpsDisplay={fpsDisplay}
          isMobileUi={false}
          recommendedDest={recommendedDest}
          cameraYaw={threeRendererRef.current?.yaw ?? 0}
          regionAlert={regionAlert}
        />
      )}

      {/* PC Discord-Style Voice Chat Mini-Overlay (Hidden in Mobile Mode) */}
      {mode === 'online' && !isMobileUi && (
        <VoiceChatOverlay
          voiceChat={voiceChatState}
          compact={false}
          onToggleMute={() => voiceChatRef.current?.setMuted(!voiceChatState.muted)}
          onToggleDeafen={() => voiceChatRef.current?.setDeafened(!voiceChatState.deafened)}
          onEnableMic={() => void voiceChatRef.current?.ensureChatMicTrack()}
          onChangePeerVolume={(peerId, vol) => voiceChatRef.current?.setPeerVolume(peerId, vol)}
        />
      )}

      {/* Completely Dedicated Mobile HUD & Touch Controls */}
      {isMobileUi && inspectedPlayer && (
        <MobileHudOverlay
          mode={mode}
          player={inspectedPlayer}
          totalOnlinePlayers={hudSnapshot?.players.length ?? 0}
          activeRoomCode={activeRoomCode}
          copiedCode={copiedCode}
          onCopyCode={handleCopyCode}
          currentZone={currentZone}
          activeDungeon={activeDungeon}
          safeCityHere={safeCityHere}
          myDeathBags={myDeathBags}
          crosshairTarget={crosshairTarget}
          nearbyNpc={nearbyNpc}
          voiceState={voiceState}
          voiceChat={voiceChatState}
          flashlightOn={flashlightOn}
          viewMode={viewMode}
          audioEnabled={audioEnabled}
          isFullscreen={isFullscreen}
          showFps={graphicsSettings.showFps}
          fpsDisplay={fpsDisplay}
          recommendedDest={recommendedDest}
          cameraYaw={threeRendererRef.current?.yaw ?? 0}
          regionAlert={regionAlert}
          saveToast={saveToast}
          controlsHidden={Boolean(
            showOptions ||
              showVoiceTest ||
              showWorldMap ||
              showTutorial ||
              showSaveModal ||
              quickbarMenuSlot !== null ||
              activeNpcId ||
              activeDrawer
          )}
          minimapCanvasRef={minimapCanvasRef}
          minimapW={MINIMAP_W}
          minimapH={MINIMAP_H}
          onJoystickMove={(r, b) => inputRef.current.setTouchJoystick(r, b)}
          onCameraRotate={(dYaw, dPitch) => threeRendererRef.current?.rotateCamera(dYaw, dPitch)}
          onBasicChange={(down) => {
            soundEngine.unlock();
            inputRef.current.touchBasic = down;
          }}
          onBlockChange={(down) => {
            inputRef.current.touchBlocking = down;
          }}
          onJumpChange={(down) => {
            inputRef.current.touchJump = down;
          }}
          onInteractChange={(down) => {
            inputRef.current.touchInteract = down;
          }}
          onSelectSkill={handleSelectSkill}
          onCancelCast={handleCancelCast}
          onStopChannel={handleStopChannel}
          onUsePotion={handleUsePotion}
          onOpenQuickbarMenu={(slotIdx) => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setActiveNpcId(null);
            setQuickbarMenuSlot(slotIdx);
          }}
          onToggleSpellVoice={handleToggleVoice}
          onOpenVoiceTest={() => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowVoiceTest(true);
          }}
          onToggleRtcMute={() => voiceChatRef.current?.setMuted(!voiceChatState.muted)}
          onToggleRtcDeafen={() => voiceChatRef.current?.setDeafened(!voiceChatState.deafened)}
          onEnableRtcMic={() => void voiceChatRef.current?.ensureChatMicTrack()}
          onChangePeerVolume={(peerId, vol) => voiceChatRef.current?.setPeerVolume(peerId, vol)}
          onToggleDrawer={(tab) => {
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setActiveDrawer((cur) => (cur === tab ? null : tab));
          }}
          onOpenWorldMap={() => {
            setActiveDrawer(null);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowWorldMap(true);
          }}
          onOpenOptions={() => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowOptions(true);
          }}
          onOpenSaveMenu={() => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowSaveModal(true);
          }}
          onOpenTutorial={() => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(null);
            setShowTutorial(true);
          }}
          onOpenNpc={(npcId) => {
            setActiveDrawer(null);
            setShowWorldMap(false);
            setShowOptions(false);
            setShowVoiceTest(false);
            setShowTutorial(false);
            setShowSaveModal(false);
            setQuickbarMenuSlot(null);
            setActiveNpcId(npcId);
          }}
          onRest={(pid) => handleRest(pid)}
          onToggleFlashlight={() => {
            if (threeRendererRef.current) {
              setFlashlightOn(threeRendererRef.current.toggleFlashlight());
            }
          }}
          onToggleViewMode={handleToggleViewMode}
          onToggleAudio={toggleAudio}
          onToggleFullscreen={toggleFullscreen}
          onResetWorld={handleResetWorld}
          onLeaveGame={handleLeaveGame}
        />
      )}

      {/* Standalone Dedicated Menus: Inventario [I], Héroe [B], Grimorio [K], Misiones/Gremio [J], Grupo [C] */}
      {activeDrawer && inspectedPlayer && activeDrawer === 'online' && (
        <div
          className="fixed top-14 right-2 sm:right-3 bottom-16 sm:bottom-24 z-40 w-[min(360px,calc(100vw-16px))] bg-[#0b1018]/97 border-2 border-[#b98942]/70 rounded-xl shadow-2xl flex flex-col overflow-hidden cursor-default touch-none"
          onTouchStart={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#101622] border-b border-[#30363d] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-emerald-400 shrink-0" />
              <h2 className="font-pixel text-xs sm:text-sm text-amber-400 truncate">
                Grupo Online ({hudSnapshot?.players.length ?? 0})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer(null)}
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-1.5 rounded bg-[#0d1117] border border-[#30363d] hover:border-red-400 text-[#e6edf3] flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Cerrar menú"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain p-3 space-y-3">
            {mode === 'online' && hudSnapshot && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-[#8b949e]">
                  <span>Grupo Online ({hudSnapshot.players.length})</span>
                  <span className="font-mono-num text-emerald-400">
                    {wsStatus === 'connected' ? 'En línea' : 'Reconectando'}
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  {hudSnapshot.players.map((pl) => (
                    <div
                      key={pl.id}
                      className="flex items-center justify-between px-2 py-1 bg-[#0d1117] border border-[#30363d] rounded"
                    >
                      <span className="truncate text-[#e6edf3]">{pl.name}</span>
                      <span className="font-mono-num text-[#8b949e]">
                        Nv.{pl.level} · {Math.ceil(pl.hp)}/{pl.maxHp}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-[#30363d] space-y-2">
                  <div className="h-44 overflow-y-auto touch-pan-y overscroll-contain space-y-1 text-xs bg-[#0d1117] border border-[#30363d] rounded p-2">
                    {chat.map((c) => (
                      <div key={c.id} className={c.system ? 'text-amber-400/90' : 'text-[#c9d1d9]'}>
                        {!c.system && (
                          <span className="font-semibold text-sky-400 mr-1">{c.sender}:</span>
                        )}
                        <span>{c.text}</span>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleSendChat} className="flex gap-1.5">
                    <input
                      type="text"
                      maxLength={140}
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Escribir al grupo..."
                      className="flex-1 px-2.5 py-1.5 text-xs bg-[#0d1117] border border-[#30363d] rounded text-[#e6edf3] focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#0d1117] rounded cursor-pointer"
                      aria-label="Enviar mensaje"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeDrawer && inspectedPlayer && activeDrawer !== 'online' && (
        <div
          className="fixed inset-0 z-40 bg-black/78 flex items-center justify-center p-1.5 sm:p-4 cursor-default touch-none"
          onTouchStart={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => setActiveDrawer(null)}
        >
          <div
            className="w-full max-w-6xl h-[min(92dvh,820px)] bg-[#0b1018] border-2 border-[#b98942]/70 rounded-xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#101622] border-b border-[#30363d] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {activeDrawer === 'grimoire' && (
                  <>
                    <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
                    <h2 className="font-pixel text-xs sm:text-sm text-amber-400 truncate">
                      Grimorio de Conjuros y Voz{mode !== 'local' ? ' [K]' : ''}
                    </h2>
                  </>
                )}
                {activeDrawer === 'hero' && (
                  <>
                    <User className="w-4 h-4 text-amber-400 shrink-0" />
                    <h2 className="font-pixel text-xs sm:text-sm text-amber-400 truncate">
                      Héroe y Atributos [B]
                    </h2>
                  </>
                )}
                {activeDrawer === 'inventory' && (
                  <>
                    <Backpack className="w-4 h-4 text-emerald-400 shrink-0" />
                    <h2 className="font-pixel text-xs sm:text-sm text-amber-400 truncate">
                      Inventario y Equipo{mode !== 'local' ? ' [I]' : ''}
                    </h2>
                  </>
                )}
                {activeDrawer === 'quests' && (
                  <>
                    <ScrollText className="w-4 h-4 text-amber-300 shrink-0" />
                    <h2 className="font-pixel text-xs sm:text-sm text-amber-400 truncate">
                      Misiones y Gremio [J]
                    </h2>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="p-1.5 rounded bg-[#0d1117] border border-[#30363d] hover:border-red-400 text-[#e6edf3] cursor-pointer shrink-0"
                aria-label="Cerrar menú"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden p-3 sm:p-4">
              {activeDrawer === 'grimoire' && (
                <GrimoirePanel
                  player={inspectedPlayer}
                  voiceState={voiceState}
                  onToggleVoice={handleToggleVoice}
                  onChangeDialect={handleChangeVoiceDialect}
                  onSelectSkill={handleSelectSkill}
                  onCancelCast={handleCancelCast}
                  onStopChannel={handleStopChannel}
                  onOpenVoiceTest={() => {
                    setActiveDrawer(null);
                    setShowVoiceTest(true);
                  }}
                  onAssignQuickbarSlot={handleSetQuickbarSlot}
                />
              )}

              {activeDrawer === 'hero' && (
                <HeroPanel
                  player={inspectedPlayer}
                  onUpgradeStat={handleUpgradeStat}
                />
              )}

              {activeDrawer === 'inventory' && (
                <InventoryPanel
                  player={inspectedPlayer}
                  onEquipInventory={handleEquipInventory}
                  onUnequipSlot={handleUnequipSlot}
                  onMoveInventoryItem={handleMoveInventoryItem}
                  onUseInventoryPotion={handleUseInventoryPotion}
                  onSellInventory={handleSellInventory}
                  onDropInventory={handleDropInventory}
                  onUsePotion={handleUsePotion}
                  onAssignQuickbarSlot={handleSetQuickbarSlot}
                />
              )}

              {activeDrawer === 'quests' && (
                <QuestsGuildPanel player={inspectedPlayer} />
              )}
            </div>
          </div>
        </div>
      )}

      {showWorldMap && inspectedPlayer && (
        <div onMouseDown={(e) => e.stopPropagation()} className="cursor-default">
          <WorldMapModal
            player={inspectedPlayer}
            dungeons={hudSnapshot?.dungeons ?? []}
            deathBags={hudSnapshot?.deathBags ?? []}
            fog={fogRef.current}
            recommendedDest={recommendedDest}
            demonKingDefeated={Boolean(hudSnapshot?.demonKingDefeated)}
            onClose={() => setShowWorldMap(false)}
            onTeleport={(waystoneId) => handleTeleportWaystone(inspectedPlayer.id, waystoneId)}
            onRest={() => handleRest(inspectedPlayer.id)}
          />
        </div>
      )}

      {activeNpc && inspectedPlayer && hudSnapshot && (
        <div onMouseDown={(e) => e.stopPropagation()} className="cursor-default">
          <NpcExchangeModal
            npc={activeNpc}
            player={inspectedPlayer}
            allPlayers={hudSnapshot.players}
            onClose={() => setActiveNpcId(null)}
            onRest={() => handleRest(inspectedPlayer.id)}
            onRegisterGuild={(npcId) => handleRegisterGuild(inspectedPlayer.id, npcId)}
            onAcceptQuest={(npcId, questId) => handleAcceptQuest(inspectedPlayer.id, npcId, questId)}
            onCompleteQuest={(npcId, questId) =>
              handleCompleteQuest(inspectedPlayer.id, npcId, questId)
            }
            onBuySkill={(npcId, skillId) => handleBuyNpcSkill(inspectedPlayer.id, npcId, skillId)}
            onBuyNpcItem={(npcId, itemIndex) => handleBuyNpcItem(inspectedPlayer.id, npcId, itemIndex)}
            onBuyPotion={(kind) =>
              handleBuyShop(
                inspectedPlayer.id,
                kind === 'hp'
                  ? 'hp_potion'
                  : kind === 'mp'
                  ? 'mp_potion'
                  : kind === 'energy'
                  ? 'energy_potion'
                  : 'escape_potion'
              )
            }
            onCraftRecipe={(npcId, recipeId) =>
              handleCraftRecipe(inspectedPlayer.id, npcId, recipeId)
            }
            onEnchantEquipped={(slot) => handleEnchantEquipped(inspectedPlayer.id, slot)}
            onRepairItem={(npcId, target) => handleRepairItem(inspectedPlayer.id, npcId, target)}
            onRepairAll={(npcId) => handleRepairAll(inspectedPlayer.id, npcId)}
            onSellInventoryItem={(itemId) => handleSellInventory(inspectedPlayer.id, itemId)}
            onExchangeCurrency={(dir, amt) => handleExchangeCurrency(inspectedPlayer.id, dir, amt)}
            onTradePlayer={(targetId, amt) => handleTradePlayer(inspectedPlayer.id, targetId, amt)}
          />
        </div>
      )}

      {quickbarMenuSlot !== null && inspectedPlayer && (
        <QuickbarAssignModal
          player={inspectedPlayer}
          initialSlot={quickbarMenuSlot}
          onAssignSlot={handleSetQuickbarSlot}
          onClose={() => setQuickbarMenuSlot(null)}
        />
      )}

      {showOptions && (
        <div onMouseDown={(e) => e.stopPropagation()} className="cursor-default">
          <OptionsModal
            audioEnabled={audioEnabled}
            onToggleAudio={toggleAudio}
            audioVolume={audioVolume}
            onChangeAudioVolume={handleChangeAudioVolume}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            voiceDialect={voiceState.dialect}
            onChangeVoiceDialect={handleChangeVoiceDialect}
            voiceListening={voiceState.listening}
            voiceError={voiceState.error}
            onOpenVoiceTest={() => {
              setShowOptions(false);
              setShowVoiceTest(true);
            }}
            graphicsSettings={graphicsSettings}
            onChangeGraphicsSettings={handleChangeGraphicsSettings}
            uiPreference={uiPreference}
            onChangeUiPreference={handleChangeUiPreference}
            onClose={() => setShowOptions(false)}
          />
        </div>
      )}

      {showVoiceTest && (
        <VoiceTestModal
          voiceState={voiceState}
          onToggleVoice={handleToggleVoice}
          onRestartVoice={handleRestartVoice}
          onChangeEngine={handleChangeVoiceEngine}
          onChangeDeviceId={handleChangeVoiceDeviceId}
          onChangeDialect={handleChangeVoiceDialect}
          onClearHistory={handleClearVoiceHistory}
          onClose={() => setShowVoiceTest(false)}
        />
      )}

      {showTutorial && <TutorialModal onClose={handleCloseTutorial} />}

      {showSaveModal && (
        <SaveSlotsModal
          context="ingame"
          slots={saveSlots}
          selectedOnlineHeroSlotId={selectedOnlineSaveSlotId}
          cloudUser={cloudUser}
          cloudBusy={cloudBusy}
          cloudError={cloudError}
          onSignInGoogle={handleSignInGoogle}
          onSignOutGoogle={handleSignOutGoogle}
          onSyncCloud={handleSyncCloud}
          onSaveToSlot={handleSaveToSlot}
          onLoadFromSlot={handleLoadSavedGame}
          onDeleteSlot={handleDeleteSlot}
          onClose={() => setShowSaveModal(false)}
        />
      )}
      {worldLoadState.active && (
        <div
          className="fixed inset-0 z-50 bg-[#070b11]/95 flex flex-col items-center justify-center p-6 pointer-events-auto cursor-default"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-md bg-[#0b1018] border-2 border-[#b98942]/80 rounded-xl p-5 shadow-2xl space-y-3 text-center">
            <div className="font-pixel text-sm sm:text-base text-amber-300">
              Cargando Continente por Sectores
            </div>
            <div className="w-full h-3 bg-[#161b22] border border-[#30363d] rounded overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-[width] duration-100"
                style={{ width: `${Math.max(4, Math.min(100, worldLoadState.pct))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-mono-num text-[#c9d1d9]">
              <span className="truncate">{worldLoadState.label}</span>
              <span className="text-amber-300 font-bold shrink-0">{worldLoadState.pct}%</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
