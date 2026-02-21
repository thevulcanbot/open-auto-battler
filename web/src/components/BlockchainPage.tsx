import React, { useEffect, useState, useRef } from 'react';
import { useBlockchainStore } from '../store/blockchainStore';
import { useGameStore } from '../store/gameStore';
import { GameOverScreen } from './GameOverScreen';
import { GameShell } from './GameShell';
import { SetPreviewOverlay } from './SetPreviewOverlay';
import { RotatePrompt } from './RotatePrompt';
import { useInitGuard } from '../hooks';
import { getCardEmoji } from '../utils/emoji';
import { Link } from 'react-router-dom';

export const BlockchainPage: React.FC = () => {
  const {
    isConnected,
    isConnecting,
    connect,
    accounts,
    selectedAccount,
    selectAccount,
    chainState,
    blockNumber,
    startGame,
    abandonGame,
    refreshGameState,
    availableSets,
    fetchSets,
  } = useBlockchainStore();

  const { init, engine, view, previewSet } = useGameStore();

  const { submitTurnOnChain } = useBlockchainStore();

  const [txLoading, setTxLoading] = useState(false);
  const [selectedSetId, setSelectedSetId] = useState(0);
  const [resumeConfirmed, setResumeConfirmed] = useState(false);
  const [showAbandonConfirm, setShowAbandonConfirm] = useState(false);

  // Guard for refresh to prevent double-call
  const refreshCalled = useRef(false);

  // Initialize WASM engine and fetch sets
  useInitGuard(() => {
    void init();
    if (isConnected) {
      void fetchSets();
    }
  }, [init, isConnected, fetchSets]);

  // Sync chain state whenever engine or account changes
  useEffect(() => {
    if (!engine || !isConnected || !selectedAccount) return;
    if (refreshCalled.current) return;
    refreshCalled.current = true;
    void refreshGameState();
  }, [engine, isConnected, selectedAccount, refreshGameState]);

  // Reset resume state when game ends or is abandoned
  useEffect(() => {
    if (!chainState) {
      setResumeConfirmed(false);
      setShowAbandonConfirm(false);
    }
  }, [chainState]);

  const handleAbandonGame = async () => {
    setTxLoading(true);
    try {
      await abandonGame();
    } finally {
      setTxLoading(false);
    }
  };

  const handleStartGame = async () => {
    setTxLoading(true);
    try {
      await startGame(selectedSetId);
      setResumeConfirmed(true);
    } finally {
      setTxLoading(false);
    }
  };

  const handleSubmitTurn = async () => {
    setTxLoading(true);
    try {
      // Submit actions to the chain — the blockchain resolves the battle
      // with its own seed and opponent selection. We do NOT run endTurn()
      // locally because the local engine uses a different seed/opponent,
      // producing a different (wrong) result.
      await submitTurnOnChain();
    } finally {
      setTxLoading(false);
    }
  };

  // Show game over screen
  if (view?.phase === 'victory' || view?.phase === 'defeat') {
    return <GameOverScreen />;
  }

  if (!isConnected) {
    return (
      <div className="min-h-screen min-h-svh bg-slate-900 flex flex-col items-center justify-center p-4 text-white">
        <h1 className="text-2xl lg:text-4xl font-black mb-6 lg:mb-8 italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-600">
          BLOCKCHAIN MODE
        </h1>
        <button
          onClick={connect}
          disabled={isConnecting}
          className="bg-yellow-500 hover:bg-yellow-400 text-slate-900 font-bold py-3 px-6 lg:py-4 lg:px-8 rounded-full text-sm lg:text-base transition-all transform hover:scale-105 disabled:opacity-50"
        >
          {isConnecting ? 'CONNECTING...' : 'CONNECT WALLET'}
        </button>
        <Link to="/" className="mt-6 lg:mt-8 text-slate-400 hover:text-white underline text-sm">
          Back to Menu
        </Link>
      </div>
    );
  }

  if (!chainState) {
    return (
      <div className="h-screen h-svh bg-board-bg text-slate-200 overflow-hidden font-sans selection:bg-yellow-500/30 flex flex-col">
        <div className="flex-1 flex items-center justify-center bg-slate-950 p-4">
          <div className="text-center bg-slate-900 p-4 lg:p-8 rounded-2xl lg:rounded-3xl border border-white/5 shadow-2xl w-full max-w-sm lg:max-w-none lg:w-auto">
            <h3 className="text-xl lg:text-2xl font-bold mb-4 lg:mb-6 text-white">
              Initialize New Session
            </h3>

            {/* Connection Status & Account */}
            <div className="flex items-center justify-center gap-3 mb-6 lg:mb-8">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-lg border border-white/5">
                <div
                  className={`w-2 h-2 rounded-full ${blockNumber !== null ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}
                />
                <span className="text-xs font-mono text-slate-400">
                  {blockNumber !== null ? `#${blockNumber.toLocaleString()}` : 'Offline'}
                </span>
              </div>
              <select
                value={selectedAccount?.address}
                onChange={(e) => selectAccount(accounts.find((a) => a.address === e.target.value))}
                className="bg-slate-800 border border-white/10 rounded-lg px-2 py-1.5 text-xs outline-none focus:border-yellow-500/50"
              >
                {accounts.map((acc) => (
                  <option key={acc.address} value={acc.address}>
                    {acc.source === 'dev' ? '🛠️ ' : ''}
                    {acc.name} ({acc.address.slice(0, 6)}...)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-3 max-w-sm mx-auto mb-6 lg:mb-8">
              <label className="text-xs font-bold text-slate-500 uppercase text-left ml-1">
                Select Card Set
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={selectedSetId}
                  onChange={(e) => setSelectedSetId(Number(e.target.value))}
                  className="flex-1 bg-slate-800 border border-white/10 text-white text-sm rounded-lg px-4 py-3 focus:outline-none focus:border-yellow-500/50 cursor-pointer"
                >
                  {[...availableSets]
                    .sort((a, b) => a.id - b.id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (#{s.id}) &middot; {s.cards.length} cards
                      </option>
                    ))}
                </select>
                <button
                  onClick={() => previewSet(selectedSetId)}
                  className="px-3 py-3 text-xs font-bold border border-slate-600 text-slate-300 hover:text-white hover:border-slate-400 rounded-lg transition-all shrink-0"
                >
                  PREVIEW
                </button>
              </div>
            </div>

            <button
              onClick={handleStartGame}
              disabled={txLoading}
              className="bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black px-8 lg:px-12 py-3 lg:py-4 rounded-full text-sm lg:text-base transition-all transform hover:scale-105 disabled:opacity-50 shadow-lg shadow-yellow-500/20"
            >
              {txLoading ? 'TRANSACTING...' : 'START GAME ON-CHAIN'}
            </button>

            <div className="flex items-center justify-center gap-4 mt-4">
              <Link
                to="/blockchain/creator"
                className="text-slate-500 hover:text-slate-300 text-xs"
              >
                Creator Hub
              </Link>
              <Link to="/" className="text-slate-500 hover:text-slate-300 text-xs">
                Back to Menu
              </Link>
            </div>
          </div>
        </div>
        <SetPreviewOverlay />
        <RotatePrompt />
      </div>
    );
  }

  // Game exists on-chain but user hasn't confirmed resume
  if (!resumeConfirmed) {
    return (
      <div className="min-h-screen min-h-svh bg-slate-950 text-slate-200 font-sans selection:bg-yellow-500/30 flex flex-col">
        <div className="flex-1 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 p-4 sm:p-6 lg:p-8 rounded-2xl lg:rounded-3xl border border-white/5 shadow-2xl w-full max-w-lg lg:max-w-none lg:w-auto">
            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold mb-1 sm:mb-2 text-white text-center">
              Game in Progress
            </h3>

            {/* Connection Status & Account */}
            <div className="flex items-center justify-center gap-1.5 mt-3 sm:mt-4 mb-3 sm:mb-4">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-800 rounded-lg border border-white/5">
                <div
                  className={`w-2 h-2 rounded-full shrink-0 ${blockNumber !== null ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}
                />
                <span className="text-[0.6rem] sm:text-xs font-mono text-slate-400">
                  {blockNumber !== null ? `#${blockNumber.toLocaleString()}` : 'Offline'}
                </span>
              </div>
              <select
                value={selectedAccount?.address}
                onChange={(e) => selectAccount(accounts.find((a) => a.address === e.target.value))}
                className="bg-slate-800 border border-white/10 rounded-lg px-1.5 py-1 text-[0.6rem] sm:text-xs outline-none focus:border-yellow-500/50 min-w-0"
              >
                {accounts.map((acc) => (
                  <option key={acc.address} value={acc.address}>
                    {acc.source === 'dev' ? '🛠️ ' : ''}
                    {acc.name} ({acc.address.slice(0, 6)}...)
                  </option>
                ))}
              </select>
            </div>

            {/* Board + stats in one row */}
            {view && (
              <div className="flex items-center justify-center gap-3 sm:gap-4 mb-4 sm:mb-6">
                {/* Board cards */}
                <div className="flex gap-1 sm:gap-1.5">
                  {Array.from({ length: 5 }).map((_, i) => {
                    const unit = view.board[4 - i];
                    return (
                      <div
                        key={i}
                        className={`w-11 h-[3.2rem] sm:w-14 sm:h-16 rounded-md sm:rounded-lg border flex flex-col items-center justify-center ${
                          unit
                            ? 'bg-slate-800 border-slate-600'
                            : 'bg-slate-800/30 border-slate-700/30'
                        }`}
                      >
                        {unit ? (
                          <>
                            <span className="text-base sm:text-lg lg:text-xl">
                              {getCardEmoji(unit.id)}
                            </span>
                            <div className="flex gap-1 text-[0.5rem] sm:text-[0.6rem] font-bold mt-0.5">
                              <span className="text-yellow-400">{unit.attack}</span>
                              <span className="text-red-400">{unit.health}</span>
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-700 text-[0.5rem] sm:text-xs">-</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Stats */}
                <div className="flex flex-col gap-0.5 pl-3 sm:pl-4 border-l border-white/10 text-left">
                  <div>
                    <span className="text-base sm:text-lg font-bold text-yellow-400">
                      {view.round}
                    </span>
                    <span className="text-[0.6rem] sm:text-xs text-slate-500 ml-1">Round</span>
                  </div>
                  <div>
                    <span className="text-base sm:text-lg font-bold text-green-400">
                      {view.wins}
                    </span>
                    <span className="text-[0.6rem] sm:text-xs text-slate-500 ml-1">Wins</span>
                  </div>
                  <div>
                    <span className="text-base sm:text-lg font-bold text-red-400">
                      {view.lives}
                    </span>
                    <span className="text-[0.6rem] sm:text-xs text-slate-500 ml-1">Lives</span>
                  </div>
                </div>
              </div>
            )}

            {!showAbandonConfirm ? (
              <div className="flex gap-2 sm:gap-3 justify-center">
                <button
                  onClick={() => setResumeConfirmed(true)}
                  className="bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black px-5 sm:px-8 py-2.5 sm:py-3 rounded-full text-sm transition-all transform hover:scale-105 shadow-lg shadow-yellow-500/20"
                >
                  RESUME
                </button>
                <button
                  onClick={() => setShowAbandonConfirm(true)}
                  className="border border-red-500/30 text-red-400 hover:text-red-300 hover:border-red-500/60 font-bold px-5 sm:px-8 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm transition-all"
                >
                  ABANDON
                </button>
              </div>
            ) : (
              <div className="flex gap-2 sm:gap-3 items-center justify-center">
                <p className="text-xs text-red-300">Are you sure?</p>
                <button
                  onClick={handleAbandonGame}
                  disabled={txLoading}
                  className="bg-red-600 hover:bg-red-500 text-white font-bold px-4 py-2 rounded-lg text-xs transition-all disabled:opacity-50"
                >
                  {txLoading ? 'ABANDONING...' : 'YES'}
                </button>
                <button
                  onClick={() => setShowAbandonConfirm(false)}
                  className="bg-slate-700 hover:bg-slate-600 text-slate-300 font-bold px-4 py-2 rounded-lg text-xs transition-all"
                >
                  CANCEL
                </button>
              </div>
            )}

            <div className="text-center mt-3 sm:mt-4">
              <Link to="/" className="text-slate-500 hover:text-slate-300 text-xs">
                Back to Menu
              </Link>
            </div>
          </div>
        </div>
        <RotatePrompt />
      </div>
    );
  }

  // Game is active - render the game shell with blockchain customizations
  return (
    <div className="h-screen h-svh bg-board-bg text-slate-200 overflow-hidden font-sans selection:bg-yellow-500/30 flex flex-col">
      <GameShell
        hideEndTurn={true}
        customAction={{
          label: txLoading ? 'Submitting...' : 'Commit',
          onClick: handleSubmitTurn,
          disabled: txLoading,
          variant: 'chain',
        }}
        blockchainMode={true}
        blockNumber={blockNumber}
        accounts={accounts}
        selectedAccount={selectedAccount}
        onSelectAccount={selectAccount}
      />

      <RotatePrompt />
    </div>
  );
};
