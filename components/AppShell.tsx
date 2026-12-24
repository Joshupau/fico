'use client';

import { useEffect } from 'react';
import { installViewportFix } from '@/utils/viewport-fix';
import { registerServiceWorker } from '@/utils/register-sw';
import { UpdateBar } from '@/components/update-bar';
import { IonApp, IonContent, IonPage, IonRouterOutlet, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { Route, Redirect, useLocation } from 'react-router-dom';
import Providers from '@/queries/query-provider';
import Navbar from '@/components/navbar';
import { FloatingAgent } from '@/components/floating-agent';
import { AppBadge } from '@/components/app-badge';
import { useIsAuthenticated, useAuthLoading, useUser } from '@/store/auth-store';
import { Capacitor } from '@capacitor/core';
import { logAppActivity } from '@/queries/user/admin';
import { signalAppReady } from '@/lib/motion';
import { installSound, requestTune } from '@/lib/sound';

import SignInPage from '@/ionic-pages/SignInPage';
import SignUpPage from '@/ionic-pages/SignUpPage';
import OnboardingPage from '@/ionic-pages/OnboardingPage';
import AuthCallbackPage from '@/ionic-pages/AuthCallbackPage';
import DashboardPage from '@/ionic-pages/DashboardPage';
import StatisticsPage from '@/ionic-pages/StatisticsPage';
import ForecastPage from '@/ionic-pages/ForecastPage';
import ManagePage from '@/ionic-pages/ManagePage';
import BillsPage from '@/ionic-pages/BillsPage';
import BudgetsPage from '@/ionic-pages/BudgetsPage';
import GoalsPage from '@/ionic-pages/GoalsPage';
import DebtsPage from '@/ionic-pages/DebtsPage';
import PlannedPage from '@/ionic-pages/PlannedPage';
import WishlistPage from '@/ionic-pages/WishlistPage';
import ChatPage from '@/ionic-pages/ChatPage';
import RulesPage from '@/ionic-pages/RulesPage';
import PayPage from '@/ionic-pages/PayPage';
import InvestmentsPage from '@/ionic-pages/InvestmentsPage';
import CategoriesPage from '@/ionic-pages/CategoriesPage';
import SettingsPage from '@/ionic-pages/SettingsPage';
import ProfilePage from '@/ionic-pages/ProfilePage';
import PrivacyPage from '@/ionic-pages/PrivacyPage';
import AdminPage from '@/ionic-pages/AdminPage';
import BattlePage from '@/ionic-pages/BattlePage';
import WorldPage from '@/ionic-pages/WorldPage';
import PetPage, { PetDressPage, PetMilestonesPage } from '@/ionic-pages/PetPage';
import FriendsPage from '@/ionic-pages/FriendsPage';
import TogetherPage from '@/ionic-pages/TogetherPage';
import LiveBattlePage from '@/ionic-pages/LiveBattlePage';
import TeamBattlePage from '@/ionic-pages/TeamBattlePage';
import RaidsPage from '@/ionic-pages/RaidsPage';
import DenPage from '@/ionic-pages/DenPage';
import StablePage from '@/ionic-pages/StablePage';
import WorldBossPage from '@/ionic-pages/WorldBossPage';
import FriendChatPage from '@/ionic-pages/FriendChatPage';
import RanksPage from '@/ionic-pages/RanksPage';
import PetStatsPage from '@/ionic-pages/PetStatsPage';
import TowerPage from '@/ionic-pages/TowerPage';
import TalentsPage from '@/ionic-pages/TalentsPage';
import { ChallengeListener } from '@/components/pet/challenge-listener';
import { rememberReferral } from '@/utils/referral';
import { TransactionsPage } from '@/ionic-pages/TransactionsPage';
import { WalletsPage } from '@/ionic-pages/WalletsPage';
import { FicoLoading } from '@/components/ui/fico-loading';
import { Snowfall } from '@/components/festive-layer';

/** Pages that need a signed-in user wait for the session check, then render or go to sign-in. */
function withAuth<P extends object>(Page: React.ComponentType<P>) {
  return function Guarded(props: P) {
    const isAuthenticated = useIsAuthenticated();
    const isAuthLoading = useAuthLoading();

    if (isAuthLoading) {
      return (
        <IonPage>
          <IonContent>
            {/* Same Fico as the startup screen, so opening the app reads as one continuous load. */}
            <div className="flex h-full min-h-[60vh] items-center justify-center" role="status" aria-label="Loading">
              <FicoLoading />
            </div>
          </IonContent>
        </IonPage>
      );
    }
    // Keep the IonPage wrapper: a bare Redirect leaves Ionic with a view that has no page, i.e. a white screen.
    if (!isAuthenticated) return <IonPage><Redirect to="/signin" /></IonPage>;
    return <Page {...props} />;
  };
}

const GuardedOnboarding = withAuth(OnboardingPage);
const GuardedDashboard = withAuth(DashboardPage);
const GuardedStatistics = withAuth(StatisticsPage);
const GuardedForecast = withAuth(ForecastPage);
const GuardedManage = withAuth(ManagePage);
const GuardedBills = withAuth(BillsPage);
const GuardedBudgets = withAuth(BudgetsPage);
const GuardedGoals = withAuth(GoalsPage);
const GuardedDebts = withAuth(DebtsPage);
const GuardedPlanned = withAuth(PlannedPage);
const GuardedWishlist = withAuth(WishlistPage);
const GuardedChat = withAuth(ChatPage);
const GuardedRules = withAuth(RulesPage);
const GuardedPay = withAuth(PayPage);
const GuardedInvestments = withAuth(InvestmentsPage);
const GuardedCategories = withAuth(CategoriesPage);
const GuardedSettings = withAuth(SettingsPage);
const GuardedProfile = withAuth(ProfilePage);
const GuardedTransactions = withAuth(TransactionsPage);
const GuardedWallets = withAuth(WalletsPage);
const GuardedAdmin = withAuth(AdminPage);
const GuardedPet = withAuth(PetPage);
const GuardedBattle = withAuth(BattlePage);
const GuardedWorld = withAuth(WorldPage);
const GuardedPetDress = withAuth(PetDressPage);
const GuardedPetMilestones = withAuth(PetMilestonesPage);
const GuardedFriends = withAuth(FriendsPage);
const GuardedTogether = withAuth(TogetherPage);
const GuardedLiveBattle = withAuth(LiveBattlePage);
const GuardedTeamBattle = withAuth(TeamBattlePage);
const GuardedRaids = withAuth(RaidsPage);
const GuardedDen = withAuth(DenPage);
const GuardedStable = withAuth(StablePage);
const GuardedWorldBoss = withAuth(WorldBossPage);
const GuardedFriendChat = withAuth(FriendChatPage);
const GuardedRanks = withAuth(RanksPage);
const GuardedPetStats = withAuth(PetStatsPage);
const GuardedTower = withAuth(TowerPage);
const GuardedTalents = withAuth(TalentsPage);

setupIonicReact({
  mode: 'md', // Use Material Design by default, auto-switches on iOS
});

function AppShellInner() {
  const location = useLocation();
  const hideNav = ['/', '/signin', '/signup', '/onboarding', '/auth/callback', '/privacy'].includes(location.pathname);
  // The chat page is full screen, like other AI chat apps: no bottom nav and no Fico button.
  // A plan's group chat (/together?plan=…&chat=1) is full screen too.
  const planChat = location.pathname === '/together' && new URLSearchParams(location.search).get('chat') === '1';
  const fullScreen = hideNav || location.pathname === '/chat' || location.pathname === '/pet/chat' || planChat;
  const isAuthenticated = useIsAuthenticated();
  const isAuthLoading = useAuthLoading();
  const userId = useUser()?._id;
  // The sign-in callback only decides where to go, then reloads into that page. Nothing on it may open
  // the on-device database (see utils/onboarding.ts).
  const onCallback = location.pathname === '/auth/callback';

  // The tune under everything: the shop pages have their own, every other signed-in screen gets Home's.
  // The Map and battles ask for theirs on top, so theirs wins while they are open.
  const baseTune = !isAuthenticated || hideNav ? null : ['/wishlist', '/investments'].includes(location.pathname) ? 'shop' : 'home';
  useEffect(() => (baseTune ? requestTune(baseTune) : undefined), [baseTune]);

  // The launch splash leaves once we know which screen to show (after the session check), on the
  // frame after that screen has rendered.
  useEffect(() => {
    if (isAuthLoading) return;
    const id = requestAnimationFrame(() => signalAppReady());
    return () => cancelAnimationFrame(id);
  }, [isAuthLoading]);

  // An invite link (…?ref=CODE) opened by someone already signed in still adds the friend (useSocialSync).
  useEffect(() => rememberReferral(), []);

  // One traffic ping per app open (and per account switch).
  useEffect(() => {
    if (userId && !onCallback) void logAppActivity(Capacitor.getPlatform());
  }, [userId, onCallback]);

  return (
    <div className={`h-full flex flex-col bg-background text-foreground${!fullScreen ? ' has-bottom-nav' : ''}`}>
      {!fullScreen && <Navbar />}
      <div
        className="flex-1 relative"
      >
        {/* Keyed on the sign-in state: signing in or out rebuilds Ionic's page stack, so a page from the
            previous session can never stay mounted (and visible) behind the new one. */}
        <IonRouterOutlet
          key={isAuthLoading ? 'loading' : isAuthenticated ? 'signed-in' : 'signed-out'}
          id="main-content"
          style={{ height: '100%', position: 'relative', display: 'block' }}
        >
          <Route exact path="/signin" component={SignInPage} />
          <Route exact path="/signup" component={SignUpPage} />
          <Route exact path="/onboarding" component={GuardedOnboarding} />
          <Route exact path="/auth/callback" component={AuthCallbackPage} />
          <Route exact path="/privacy" component={PrivacyPage} />
          <Route exact path="/dashboard" component={GuardedDashboard} />
          <Route exact path="/statistics" component={GuardedStatistics} />
          <Route exact path="/forecast" component={GuardedForecast} />
          <Route exact path="/wallets" component={GuardedWallets} />
          <Route exact path="/transactions" component={GuardedTransactions} />
          <Route exact path="/manage" component={GuardedManage} />
          <Route exact path="/bills" component={GuardedBills} />
          <Route exact path="/budgets" component={GuardedBudgets} />
          <Route exact path="/goals" component={GuardedGoals} />
          <Route exact path="/debts" component={GuardedDebts} />
          <Route exact path="/planned" component={GuardedPlanned} />
          <Route exact path="/wishlist" component={GuardedWishlist} />
          <Route exact path="/chat" component={GuardedChat} />
          <Route exact path="/rules" component={GuardedRules} />
          <Route exact path="/pay" component={GuardedPay} />
          <Route exact path="/investments" component={GuardedInvestments} />
          <Route exact path="/categories" component={GuardedCategories} />
          <Route exact path="/settings" component={GuardedSettings} />
          <Route exact path="/profile" component={GuardedProfile} />
          <Route exact path="/admin" component={GuardedAdmin} />
          <Route exact path="/pet" component={GuardedPet} />
          <Route exact path="/pet/battle" component={GuardedBattle} />
          <Route exact path="/pet/world" component={GuardedWorld} />
          <Route exact path="/pet/dress" component={GuardedPetDress} />
          <Route exact path="/pet/milestones" component={GuardedPetMilestones} />
          <Route exact path="/pet/friends" component={GuardedFriends} />
          <Route exact path="/together" component={GuardedTogether} />
          <Route exact path="/pet/live" component={GuardedLiveBattle} />
          <Route exact path="/pet/team" component={GuardedTeamBattle} />
          <Route exact path="/pet/raids" component={GuardedRaids} />
          <Route exact path="/pet/den" component={GuardedDen} />
          <Route exact path="/pet/stable" component={GuardedStable} />
          <Route exact path="/pet/world-boss" component={GuardedWorldBoss} />
          <Route exact path="/pet/chat" component={GuardedFriendChat} />
          <Route exact path="/pet/ranks" component={GuardedRanks} />
          <Route exact path="/pet/stats" component={GuardedPetStats} />
          <Route exact path="/pet/tower" component={GuardedTower} />
          <Route exact path="/talents" component={GuardedTalents} />
          <Route exact path="/">
            {!isAuthLoading && <Redirect to={isAuthenticated ? '/dashboard' : '/signin'} />}
          </Route>
        </IonRouterOutlet>
      </div>
      <UpdateBar />
      <Snowfall />
      {/* The chat button would sit on the cards during a battle, and on the map's buttons. */}
      {!fullScreen && !['/pet/battle', '/pet/world', '/pet/live', '/pet/team', '/pet/tower'].includes(location.pathname) && <FloatingAgent />}
      {isAuthenticated && !onCallback && <AppBadge />}
      {isAuthenticated && !onCallback && <ChallengeListener />}
    </div>
  );
}

export default function AppShell() {
  useEffect(() => installViewportFix(), []);
  useEffect(() => registerServiceWorker(), []);
  useEffect(() => installSound(), []);
  return (
    <Providers>
      <IonApp>
        <IonReactRouter>
          <AppShellInner />
        </IonReactRouter>
      </IonApp>
    </Providers>
  );
}
