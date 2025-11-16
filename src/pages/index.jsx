import Layout from "./Layout.jsx";

import Profile from "./Profile";

import Onboarding from "./Onboarding";

import CreateCoupleOnboarding from "./CreateCoupleOnboarding";

import Discover from "./Discover";

import Matches from "./Matches";

import Chat from "./Chat";

import CoupleProfile from "./CoupleProfile";

import Goals from "./Goals";

import Events from "./Events";

import Friends from "./Friends";

import Achievements from "./Achievements";

import DateIdeas from "./DateIdeas";

import CoachPicker from "./CoachPicker";

import BookSession from "./BookSession";

import CoachingSessions from "./CoachingSessions";

import RecoveryPlan from "./RecoveryPlan";

import LovePassport from "./LovePassport";

import WeeklyQuests from "./WeeklyQuests";

import SharedGoals from "./SharedGoals";

import KindnessTracker from "./KindnessTracker";

import HomeDraft from "./HomeDraft";

import CoachOnboarding from "./CoachOnboarding";

import CoachPending from "./CoachPending";

import CoachDashboard from "./CoachDashboard";

import CoupleChat from "./CoupleChat";

import CoupleSearch from "./CoupleSearch";

import ModeratorDashboard from "./ModeratorDashboard";

import ModeratorProfile from "./ModeratorProfile";

import ModeratorConsole from "./ModeratorConsole";

import SubmitAppeal from "./SubmitAppeal";

import RiskDashboard from "./RiskDashboard";

import AuditDashboard from "./AuditDashboard";

import AnalyticsDashboard from "./AnalyticsDashboard";

import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';

const PAGES = {
    
    Profile: Profile,
    
    Onboarding: Onboarding,
    
    CreateCoupleOnboarding: CreateCoupleOnboarding,
    
    Discover: Discover,
    
    Matches: Matches,
    
    Chat: Chat,
    
    CoupleProfile: CoupleProfile,
    
    Goals: Goals,
    
    Events: Events,
    
    Friends: Friends,
    
    Achievements: Achievements,
    
    DateIdeas: DateIdeas,
    
    CoachPicker: CoachPicker,
    
    BookSession: BookSession,
    
    CoachingSessions: CoachingSessions,
    
    RecoveryPlan: RecoveryPlan,
    
    LovePassport: LovePassport,
    
    WeeklyQuests: WeeklyQuests,
    
    SharedGoals: SharedGoals,
    
    KindnessTracker: KindnessTracker,
    
    HomeDraft: HomeDraft,
    
    CoachOnboarding: CoachOnboarding,
    
    CoachPending: CoachPending,
    
    CoachDashboard: CoachDashboard,
    
    CoupleChat: CoupleChat,
    
    CoupleSearch: CoupleSearch,
    
    ModeratorDashboard: ModeratorDashboard,
    
    ModeratorProfile: ModeratorProfile,
    
    ModeratorConsole: ModeratorConsole,
    
    SubmitAppeal: SubmitAppeal,
    
    RiskDashboard: RiskDashboard,
    
    AuditDashboard: AuditDashboard,
    
    AnalyticsDashboard: AnalyticsDashboard,
    
}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    return pageName || Object.keys(PAGES)[0];
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    
    return (
        <Layout currentPageName={currentPage}>
            <Routes>            
                
                    <Route path="/" element={<Profile />} />
                
                
                <Route path="/Profile" element={<Profile />} />
                
                <Route path="/Onboarding" element={<Onboarding />} />
                
                <Route path="/CreateCoupleOnboarding" element={<CreateCoupleOnboarding />} />
                
                <Route path="/Discover" element={<Discover />} />
                
                <Route path="/Matches" element={<Matches />} />
                
                <Route path="/Chat" element={<Chat />} />
                
                <Route path="/CoupleProfile" element={<CoupleProfile />} />
                
                <Route path="/Goals" element={<Goals />} />
                
                <Route path="/Events" element={<Events />} />
                
                <Route path="/Friends" element={<Friends />} />
                
                <Route path="/Achievements" element={<Achievements />} />
                
                <Route path="/DateIdeas" element={<DateIdeas />} />
                
                <Route path="/CoachPicker" element={<CoachPicker />} />
                
                <Route path="/BookSession" element={<BookSession />} />
                
                <Route path="/CoachingSessions" element={<CoachingSessions />} />
                
                <Route path="/RecoveryPlan" element={<RecoveryPlan />} />
                
                <Route path="/LovePassport" element={<LovePassport />} />
                
                <Route path="/WeeklyQuests" element={<WeeklyQuests />} />
                
                <Route path="/SharedGoals" element={<SharedGoals />} />
                
                <Route path="/KindnessTracker" element={<KindnessTracker />} />
                
                <Route path="/HomeDraft" element={<HomeDraft />} />
                
                <Route path="/CoachOnboarding" element={<CoachOnboarding />} />
                
                <Route path="/CoachPending" element={<CoachPending />} />
                
                <Route path="/CoachDashboard" element={<CoachDashboard />} />
                
                <Route path="/CoupleChat" element={<CoupleChat />} />
                
                <Route path="/CoupleSearch" element={<CoupleSearch />} />
                
                <Route path="/ModeratorDashboard" element={<ModeratorDashboard />} />
                
                <Route path="/ModeratorProfile" element={<ModeratorProfile />} />
                
                <Route path="/ModeratorConsole" element={<ModeratorConsole />} />
                
                <Route path="/SubmitAppeal" element={<SubmitAppeal />} />
                
                <Route path="/RiskDashboard" element={<RiskDashboard />} />
                
                <Route path="/AuditDashboard" element={<AuditDashboard />} />
                
                <Route path="/AnalyticsDashboard" element={<AnalyticsDashboard />} />
                
            </Routes>
        </Layout>
    );
}

export default function Pages() {
    return (
        <Router>
            <PagesContent />
        </Router>
    );
}