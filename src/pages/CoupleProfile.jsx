
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Heart, Calendar, Camera, MapPin, Award, Plus, Edit, Users, Sparkles, Trophy, Zap, AlertCircle, BookOpen, Target, X, Check, DollarSign, Lock, Globe, Map as MapIcon, Edit as EditIcon, MessageCircle, Search } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { motion, AnimatePresence } from "framer-motion";
import { format, differenceInDays } from "date-fns";
import { ru } from "date-fns/locale";

// Entry Types for Love Passport
const ENTRY_TYPES = [
  { value: "first_date", label: "Первое свидание", icon: "💕", color: "bg-pink-100 text-pink-700" },
  { value: "trip", label: "Путешествие", icon: "✈️", color: "bg-blue-100 text-blue-700" },
  { value: "anniversary", label: "Годовщина", icon: "🎂", color: "bg-purple-100 text-purple-700" },
  { value: "checkin", label: "Чекин", icon: "📍", color: "bg-green-100 text-green-700" },
  { value: "quest", label: "Квест", icon: "🎯", color: "bg-orange-100 text-orange-700" },
  { value: "special", label: "Особое", icon: "⭐", color: "bg-yellow-100 text-yellow-700" }
];

// Visibility options for Shared Goals
const VISIBILITY_OPTIONS = [
  { value: "private", label: "Только мы", icon: Lock, color: "text-gray-600" },
  { value: "friends", label: "Видно друзьям", icon: Users, color: "text-blue-600" },
  { value: "public", label: "Видно всем", icon: Globe, color: "text-green-600" }
];

export default function CoupleProfile() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [showBreakDialog, setShowBreakDialog] = useState(false);
  
  // Love Passport states
  const [showPassportDialog, setShowPassportDialog] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [passportFormData, setPassportFormData] = useState({
    title: "",
    description: "",
    entry_date: new Date().toISOString().split('T')[0],
    photos: [],
    location: "",
    type: "checkin"
  });
  
  // Shared Goals states
  const [showGoalDialog, setShowGoalDialog] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [donationAmount, setDonationAmount] = useState("");
  const [donationMessage, setDonationMessage] = useState("");
  const [goalFormData, setGoalFormData] = useState({
    title: "",
    description: "",
    image_url: "",
    target_amount: "",
    deadline: "",
    visibility: "private"
  });

  useEffect(() => {
    loadCurrentUser();
  }, []);

  const loadCurrentUser = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
      
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
        
        if (profiles[0].status !== "in_couple") {
          navigate(createPageUrl("Discover"));
        }
      }
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  const { data: couple, isLoading: coupleLoading } = useQuery({
    queryKey: ['couple', userProfile?.couple_id],
    queryFn: async () => {
      const couples = await base44.entities.Couple.filter({ id: userProfile.couple_id });
      if (couples.length === 0) return null;
      
      const coupleData = couples[0];
      const user1Profiles = await base44.entities.UserProfile.filter({ user_id: coupleData.user1_id });
      const user2Profiles = await base44.entities.UserProfile.filter({ user_id: coupleData.user2_id });
      
      return {
        ...coupleData,
        user1: user1Profiles[0] || null,
        user2: user2Profiles[0] || null
      };
    },
    enabled: !!userProfile?.couple_id
  });

  const { data: timeline = [] } = useQuery({
    queryKey: ['timeline', couple?.id],
    queryFn: async () => {
      const events = await base44.entities.TimelineEvent.filter({ couple_id: couple.id });
      return events.sort((a, b) => new Date(b.event_date) - new Date(a.event_date));
    },
    enabled: !!couple?.id
  });

  const { data: achievements = [] } = useQuery({
    queryKey: ['achievements', couple?.id],
    queryFn: async () => {
      return await base44.entities.Achievement.filter({ couple_id: couple.id });
    },
    enabled: !!couple?.id
  });

  // Love Passport queries
  const { data: passportEntries = [] } = useQuery({
    queryKey: ['lovePassportEntries', couple?.id],
    queryFn: async () => {
      const allEntries = await base44.entities.LovePassportEntry.filter({ couple_id: couple.id });
      return allEntries.sort((a, b) => new Date(b.entry_date) - new Date(a.entry_date));
    },
    enabled: !!couple?.id
  });

  const { data: trophies = [] } = useQuery({
    queryKey: ['loveTrophies', couple?.id],
    queryFn: async () => {
      return await base44.entities.LoveTrophy.filter({ couple_id: couple.id });
    },
    enabled: !!couple?.id
  });

  // Shared Goals queries
  const { data: sharedGoals = [] } = useQuery({
    queryKey: ['sharedGoals', couple?.id],
    queryFn: async () => {
      const allGoals = await base44.entities.SharedGoal.filter({ couple_id: couple.id });
      return allGoals.sort((a, b) => {
        if (a.status === "active" && b.status !== "active") return -1;
        if (a.status !== "active" && b.status === "active") return 1;
        return new Date(b.created_date) - new Date(a.created_date);
      });
    },
    enabled: !!couple?.id
  });

  const { data: donations = [] } = useQuery({
    queryKey: ['goalDonations', selectedGoal?.id],
    queryFn: async () => {
      return await base44.entities.GoalDonation.filter({ goal_id: selectedGoal.id });
    },
    enabled: !!selectedGoal?.id
  });

  // Love Passport mutations
  const createPassportEntryMutation = useMutation({
    mutationFn: async (entryData) => {
      if (editingEntry) {
        return await base44.entities.LovePassportEntry.update(editingEntry.id, entryData);
      }
      return await base44.entities.LovePassportEntry.create({
        ...entryData,
        couple_id: couple.id
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['lovePassportEntries']);
      setShowPassportDialog(false);
      setEditingEntry(null);
      setPassportFormData({
        title: "",
        description: "",
        entry_date: new Date().toISOString().split('T')[0],
        photos: [],
        location: "",
        type: "checkin"
      });
    }
  });

  // Shared Goals mutations
  const createGoalMutation = useMutation({
    mutationFn: async (goalData) => {
      return await base44.entities.SharedGoal.create({
        ...goalData,
        couple_id: couple.id,
        target_amount: parseFloat(goalData.target_amount)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['sharedGoals']);
      setShowGoalDialog(false);
      setGoalFormData({
        title: "",
        description: "",
        image_url: "",
        target_amount: "",
        deadline: "",
        visibility: "private"
      });
    }
  });

  const addAmountMutation = useMutation({
    mutationFn: async ({ goalId, amount }) => {
      const goal = sharedGoals.find(g => g.id === goalId);
      const newAmount = goal.current_amount + parseFloat(amount);
      const isCompleted = newAmount >= goal.target_amount;
      
      await base44.entities.SharedGoal.update(goalId, {
        current_amount: newAmount,
        status: isCompleted ? "completed" : "active",
        completed_at: isCompleted ? new Date().toISOString() : null
      });

      if (isCompleted && couple) {
        await base44.entities.LovePassportEntry.create({
          couple_id: couple.id,
          title: `Мечта достигнута: ${goal.title}`,
          description: goal.description,
          entry_date: new Date().toISOString().split('T')[0],
          type: "special",
          photos: goal.image_url ? [goal.image_url] : [],
          stamps: ["Dream Completed"]
        });

        const newPoints = (couple.love_points || 0) + 500;
        await base44.entities.Couple.update(couple.id, {
          love_points: newPoints
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['sharedGoals']);
      queryClient.invalidateQueries(['couple']);
      queryClient.invalidateQueries(['lovePassportEntries']);
    }
  });

  const makeDonationMutation = useMutation({
    mutationFn: async ({ goalId, amount, message }) => {
      const goal = sharedGoals.find(g => g.id === goalId);
      
      await base44.entities.GoalDonation.create({
        goal_id: goalId,
        donor_user_id: userProfile.user_id,
        donor_couple_id: userProfile.couple_id,
        amount: parseFloat(amount),
        message: message
      });

      const newAmount = goal.current_amount + parseFloat(amount);
      const isCompleted = newAmount >= goal.target_amount;
      
      await base44.entities.SharedGoal.update(goalId, {
        current_amount: newAmount,
        status: isCompleted ? "completed" : "active",
        completed_at: isCompleted ? new Date().toISOString() : null
      });

      await base44.entities.LovePassportEntry.create({
        couple_id: goal.couple_id,
        title: `Поддержка мечты: ${goal.title}`,
        description: `Друзья внесли вклад в вашу мечту`,
        entry_date: new Date().toISOString().split('T')[0],
        type: "special",
        stamps: ["Supported by Friends"]
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['sharedGoals']);
      queryClient.invalidateQueries(['goalDonations']);
      setDonationAmount("");
      setDonationMessage("");
      setSelectedGoal(null);
    }
  });

  const getDaysTogeter = () => {
    if (!couple?.relationship_start) return 0;
    return differenceInDays(new Date(), new Date(couple.relationship_start));
  };

  const getLevel = () => {
    if (!couple?.love_points) return 1;
    return Math.floor(couple.love_points / 1000) + 1;
  };

  const getPointsToNextLevel = () => {
    const currentLevel = getLevel();
    const currentPoints = couple?.love_points || 0;
    return 1000 - (currentPoints % 1000);
  };

  const getLevelProgress = () => {
    const currentPoints = couple?.love_points || 0;
    const progressInCurrentLevel = currentPoints % 1000;
    return (progressInCurrentLevel / 1000) * 100;
  };

  const handleBreakRelationship = async () => {
    try {
      if (!couple?.id || !currentUser?.id) {
        console.error("Couple ID or Current User ID is missing.");
        return;
      }
      await base44.entities.Couple.update(couple.id, {
        relationship_status: "break_attempted",
        break_initiated_by: currentUser.id,
        break_initiated_at: new Date().toISOString()
      });
      
      queryClient.invalidateQueries({ queryKey: ['couple'] });
      setShowBreakDialog(false);
    } catch (error) {
      console.error("Error updating relationship status:", error);
    }
  };

  const handleGetCoaching = () => {
    setShowBreakDialog(false);
    navigate(createPageUrl("CoachPicker"));
  };

  // Love Passport handlers
  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setPassportFormData(prev => ({
        ...prev,
        photos: [...prev.photos, file_url]
      }));
    } catch (error) {
      console.error("Error uploading photo:", error);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhoto = (index) => {
    setPassportFormData(prev => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index)
    }));
  };

  const handleEditEntry = (entry) => {
    setEditingEntry(entry);
    setPassportFormData({
      title: entry.title || "",
      description: entry.description || "",
      entry_date: entry.entry_date || new Date().toISOString().split('T')[0],
      photos: entry.photos || [],
      location: entry.location || "",
      type: entry.type || "checkin"
    });
    setShowPassportDialog(true);
  };

  const handlePassportSubmit = () => {
    createPassportEntryMutation.mutate(passportFormData);
  };

  const getTypeInfo = (type) => {
    return ENTRY_TYPES.find(t => t.value === type) || ENTRY_TYPES[0];
  };

  const getUniqueLocations = () => {
    const locations = passportEntries
      .filter(e => e.location && e.coordinates)
      .map(e => ({
        location: e.location,
        coordinates: e.coordinates,
        entries: passportEntries.filter(ent => ent.location === e.location).length
      }));
    
    const uniqueMap = new Map();
    locations.forEach(loc => {
      if (!uniqueMap.has(loc.location)) {
        uniqueMap.set(loc.location, loc);
      }
    });
    
    return Array.from(uniqueMap.values());
  };

  // Shared Goals handlers
  const handleGoalPhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setGoalFormData(prev => ({ ...prev, image_url: file_url }));
    } catch (error) {
      console.error("Error uploading photo:", error);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleGoalSubmit = () => {
    createGoalMutation.mutate(goalFormData);
  };

  const getProgress = (goal) => {
    return Math.min(100, (goal.current_amount / goal.target_amount) * 100);
  };

  const getVisibilityInfo = (visibility) => {
    return VISIBILITY_OPTIONS.find(v => v.value === visibility) || VISIBILITY_OPTIONS[0];
  };

  if (coupleLoading || !userProfile || !couple) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const uniqueLocations = getUniqueLocations();
  const activeGoals = sharedGoals.filter(g => g.status === "active");
  const completedGoals = sharedGoals.filter(g => g.status === "completed");

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Break Attempt Alert */}
      {couple.relationship_status === "break_attempted" && (
        <Card className="border-2 border-orange-300 bg-orange-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <AlertCircle className="w-8 h-8 text-orange-600 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="font-semibold text-orange-900 text-lg mb-2">
                  Попытка разрыва отношений
                </h3>
                <p className="text-orange-700 mb-4">
                  Один из партнеров хочет завершить отношения. Вам доступна бесплатная консультация с профессиональным коучем для спасения отношений.
                </p>
                <div className="flex gap-3">
                  <Button
                    onClick={handleGetCoaching}
                    className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700"
                  >
                    Получить бесплатную консультацию
                  </Button>
                  <Button
                    variant="outline"
                    className="border-orange-300 text-orange-700"
                    onClick={() => setShowBreakDialog(true)}
                  >
                    Всё равно разорвать
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Coaching in Progress Alert */}
      {couple.relationship_status === "coaching_in_progress" && (
        <Card className="border-2 border-blue-300 bg-blue-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <Heart className="w-8 h-8 text-blue-600 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="font-semibold text-blue-900 text-lg mb-2">
                  Идёт работа с коучем
                </h3>
                <p className="text-blue-700 mb-4">
                  Вы начали работу с профессиональным коучем. Разрыв отношений временно заблокирован до завершения консультации.
                </p>
                <Button
                  onClick={() => navigate(createPageUrl("CoachingSessions"))}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Перейти к сессиям
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recovered Badge */}
      {couple.relationship_status === "recovered" && (
        <Card className="border-2 border-green-300 bg-gradient-to-r from-green-50 to-emerald-50">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center">
                <Heart className="w-6 h-6 text-white fill-white" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-green-900 text-lg">
                  🎉 Отношения спасены!
                </h3>
                <p className="text-green-700">
                  Вы прошли консультацию и решили работать над отношениями. Продолжайте в том же духе!
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="main" className="space-y-6">
        <TabsList className="grid w-full grid-cols-5 max-w-3xl mx-auto">
          <TabsTrigger value="main">Основное</TabsTrigger>
          <TabsTrigger value="passport">Паспорт</TabsTrigger>
          <TabsTrigger value="timeline">Хроника</TabsTrigger>
          <TabsTrigger value="goals">Мечты</TabsTrigger>
          <TabsTrigger value="trophies">Трофеи</TabsTrigger>
        </TabsList>

        {/* Main Tab */}
        <TabsContent value="main" className="space-y-6">
          {/* Hero Section */}
          <Card className="overflow-hidden border-none shadow-xl">
            <div className="h-48 bg-gradient-to-r from-pink-400 via-purple-400 to-orange-400 relative">
              <div className="absolute inset-0 bg-black/20" />
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
                <div className="text-white">
                  <h1 className="text-4xl font-bold drop-shadow-lg">{couple.couple_name}</h1>
                  <p className="text-lg drop-shadow flex items-center gap-2 mt-1">
                    <Heart className="w-5 h-5 fill-white" />
                    {getDaysTogeter()} дней вместе
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-white/90 backdrop-blur rounded-full px-4 py-2 flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-yellow-600" />
                    <div>
                      <p className="text-xs text-gray-600">Уровень {getLevel()}</p>
                      <p className="text-sm font-bold text-gray-900">{couple.love_points || 0} очков</p>
                    </div>
                  </div>
                  
                  {couple.relationship_status === "active_couple" && (
                    <AlertDialog open={showBreakDialog} onOpenChange={setShowBreakDialog}>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="bg-red-50 border-red-200 text-red-600 hover:bg-red-100"
                        >
                          Разорвать пару
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="max-w-md">
                        <AlertDialogHeader>
                          <AlertDialogTitle className="flex items-center gap-2">
                            <AlertCircle className="w-6 h-6 text-orange-600" />
                            Вы уверены?
                          </AlertDialogTitle>
                          <AlertDialogDescription className="space-y-4 text-base">
                            <p>
                              Вы собираетесь завершить отношения. Это серьёзный шаг.
                            </p>
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                              <p className="font-semibold text-blue-900 mb-2">
                                💙 Перед разрывом доступна бесплатная консультация
                              </p>
                              <p className="text-sm text-blue-700">
                                Профессиональный relationship-коуч поможет понять, стоит ли прекращать отношения или есть шанс всё исправить.
                              </p>
                            </div>
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter className="flex-col sm:flex-col gap-2">
                          <Button
                            onClick={handleGetCoaching}
                            className="w-full bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700"
                          >
                            Получить бесплатную консультацию
                          </Button>
                          <AlertDialogAction
                            onClick={handleBreakRelationship}
                            className="w-full bg-red-500 hover:bg-red-600"
                          >
                            Всё равно разорвать
                          </AlertDialogAction>
                          <AlertDialogCancel className="w-full">Отмена</AlertDialogCancel>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </div>
            </div>

            <CardContent className="p-6">
              {/* Couple Photo & Info */}
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex gap-4 items-center">
                  {couple.couple_photo ? (
                    <img
                      src={couple.couple_photo}
                      alt="Couple"
                      className="w-32 h-32 rounded-2xl object-cover shadow-lg border-4 border-white -mt-16"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-2xl bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center shadow-lg border-4 border-white -mt-16">
                      <Heart className="w-16 h-16 text-pink-500 fill-pink-500" />
                    </div>
                  )}
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      {couple.user1?.photos?.[0] ? (
                        <img
                          src={couple.user1.photos[0]}
                          alt={couple.user1.display_name}
                          className="w-20 h-20 rounded-full object-cover mx-auto border-2 border-pink-200"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-full bg-pink-100 flex items-center justify-center mx-auto">
                          <Heart className="w-8 h-8 text-pink-400" />
                        </div>
                      )}
                      <p className="font-medium mt-2">{couple.user1?.display_name}</p>
                    </div>

                    <div className="text-center">
                      {couple.user2?.photos?.[0] ? (
                        <img
                          src={couple.user2.photos[0]}
                          alt={couple.user2.display_name}
                          className="w-20 h-20 rounded-full object-cover mx-auto border-2 border-purple-200"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-full bg-purple-100 flex items-center justify-center mx-auto">
                          <Heart className="w-8 h-8 text-purple-400" />
                        </div>
                      )}
                      <p className="font-medium mt-2">{couple.user2?.display_name}</p>
                    </div>
                  </div>
                </div>

                <div className="flex-1 space-y-4">
                  {couple.couple_bio && (
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">О нас</h3>
                      <p className="text-gray-700">{couple.couple_bio}</p>
                    </div>
                  )}

                  {couple.how_we_met && (
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">Как мы познакомились</h3>
                      <p className="text-gray-700">{couple.how_we_met}</p>
                    </div>
                  )}

                  {couple.relationship_start && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Calendar className="w-4 h-4" />
                      Вместе с {format(new Date(couple.relationship_start), "d MMMM yyyy", { locale: ru })}
                    </div>
                  )}

                  {couple.interests && couple.interests.length > 0 && (
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">Общие интересы</h3>
                      <div className="flex flex-wrap gap-2">
                        {couple.interests.map((interest, index) => (
                          <Badge key={index} variant="secondary" className="bg-pink-100 text-pink-700">
                            {interest}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Level Progress Card */}
          <Card className="border-none shadow-xl overflow-hidden">
            <div className="bg-gradient-to-r from-yellow-400 via-orange-400 to-pink-400 p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-2xl font-bold text-white drop-shadow">Уровень {getLevel()}</h3>
                  <p className="text-white/90 drop-shadow">Прогресс до следующего уровня</p>
                </div>
                <div className="text-center bg-white/20 backdrop-blur rounded-xl px-4 py-2">
                  <Trophy className="w-8 h-8 text-white mx-auto mb-1" />
                  <p className="text-sm text-white font-bold">{getPointsToNextLevel()} очков</p>
                </div>
              </div>
              <div className="h-4 bg-white/30 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${getLevelProgress()}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className="h-full bg-white rounded-full shadow-lg"
                />
              </div>
              <div className="flex justify-between mt-2">
                <span className="text-sm text-white/80">{couple.love_points % 1000 || 0} / 1000</span>
                <span className="text-sm text-white/80">Уровень {getLevel() + 1}</span>
              </div>
            </div>
          </Card>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="border-none shadow-lg hover:shadow-xl transition-shadow">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 mx-auto mb-3 bg-pink-100 rounded-full flex items-center justify-center">
                  <Heart className="w-6 h-6 text-pink-500" />
                </div>
                <p className="text-3xl font-bold text-gray-900">{getDaysTogeter()}</p>
                <p className="text-sm text-gray-600">Дней вместе</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg hover:shadow-xl transition-shadow">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 mx-auto mb-3 bg-yellow-100 rounded-full flex items-center justify-center">
                  <Trophy className="w-6 h-6 text-yellow-600" />
                </div>
                <p className="text-3xl font-bold text-gray-900">{couple.love_points || 0}</p>
                <p className="text-sm text-gray-600">Очков любви</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg hover:shadow-xl transition-shadow">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 mx-auto mb-3 bg-purple-100 rounded-full flex items-center justify-center">
                  <Award className="w-6 h-6 text-purple-500" />
                </div>
                <p className="text-3xl font-bold text-gray-900">{achievements.length}</p>
                <p className="text-sm text-gray-600">Достижений</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg hover:shadow-xl transition-shadow">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 mx-auto mb-3 bg-orange-100 rounded-full flex items-center justify-center">
                  <Zap className="w-6 h-6 text-orange-500" />
                </div>
                <p className="text-3xl font-bold text-gray-900">{couple.streak_days || 0}</p>
                <p className="text-sm text-gray-600">Дней активности</p>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
            <Button
              onClick={() => navigate(createPageUrl("WeeklyQuests"))}
              className="h-24 flex flex-col gap-2 bg-gradient-to-br from-orange-500 via-pink-500 to-purple-500 hover:from-orange-600 hover:via-pink-600 hover:to-purple-600 relative overflow-hidden group"
            >
              <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
              <Sparkles className="w-8 h-8 relative z-10" />
              <span className="relative z-10 font-semibold">Квесты</span>
              <Badge className="absolute top-2 right-2 bg-yellow-400 text-yellow-900 text-xs">AI</Badge>
            </Button>

            <Button
              onClick={() => navigate(createPageUrl("KindnessTracker"))}
              className="h-24 flex flex-col gap-2 bg-gradient-to-br from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700"
            >
              <Heart className="w-8 h-8" />
              <span>Доброта</span>
            </Button>

            <Button
              onClick={() => navigate(createPageUrl("HomeDraft"))}
              className="h-24 flex flex-col gap-2 bg-gradient-to-br from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700"
            >
              <Award className="w-8 h-8" />
              <span>Дом</span>
            </Button>
            
            <Button
              onClick={() => navigate(createPageUrl("Events"))}
              className="h-24 flex flex-col gap-2 bg-gradient-to-br from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700"
            >
              <Calendar className="w-8 h-8" />
              <span>События</span>
            </Button>

            <Button
              onClick={() => navigate(createPageUrl("CoupleChat"))}
              className="h-24 flex flex-col gap-2 bg-gradient-to-br from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
            >
              <MessageCircle className="w-8 h-8" />
              <span>Чат</span>
            </Button>

            <Button
              onClick={() => navigate(createPageUrl("Friends"))}
              className="h-24 flex flex-col gap-2 bg-gradient-to-br from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700"
            >
              <Users className="w-8 h-8" />
              <span>Друзья</span>
            </Button>
          </div>
        </TabsContent>

        {/* Quests Tab */}
        <TabsContent value="quests" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold flex items-center gap-3">
                <Sparkles className="w-7 h-7 text-purple-500" />
                Weekly Quests
              </h2>
              <p className="text-gray-600 mt-1">
                Персональные задания для укрепления отношений
              </p>
            </div>
            <Button onClick={() => navigate(createPageUrl("WeeklyQuests"))}>
              Все квесты
            </Button>
          </div>

          <iframe
            src={createPageUrl("WeeklyQuests")}
            className="w-full h-[600px] rounded-xl border-none shadow-xl"
            title="Weekly Quests"
          />
        </TabsContent>

        {/* Passport Tab */}
        <TabsContent value="passport" className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold flex items-center gap-3">
                <BookOpen className="w-7 h-7 text-purple-500" />
                Love Passport
              </h2>
              <p className="text-gray-600 mt-1">
                {passportEntries.length} записей • {uniqueLocations.length} мест
              </p>
            </div>
            
            <Dialog open={showPassportDialog} onOpenChange={(open) => {
              setShowPassportDialog(open);
              if (!open) {
                setEditingEntry(null);
                setPassportFormData({
                  title: "",
                  description: "",
                  entry_date: new Date().toISOString().split('T')[0],
                  photos: [],
                  location: "",
                  type: "checkin"
                });
              }
            }}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600">
                  <Plus className="w-4 h-4 mr-2" />
                  Добавить запись
                </Button>
              </DialogTrigger>
              
              <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingEntry ? "Редактировать запись" : "Новая запись в паспорте"}</DialogTitle>
                </DialogHeader>
                
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Название</Label>
                    <Input
                      value={passportFormData.title}
                      onChange={(e) => setPassportFormData({ ...passportFormData, title: e.target.value })}
                      placeholder="Например: Поездка в Париж"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Тип записи</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {ENTRY_TYPES.map((type) => (
                        <button
                          key={type.value}
                          onClick={() => setPassportFormData({ ...passportFormData, type: type.value })}
                          className={`p-3 rounded-lg text-center transition-all ${
                            passportFormData.type === type.value
                              ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg"
                              : "bg-gray-100 hover:bg-gray-200"
                          }`}
                        >
                          <div className="text-2xl mb-1">{type.icon}</div>
                          <p className="text-xs font-medium">{type.label}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Дата</Label>
                    <Input
                      type="date"
                      value={passportFormData.entry_date}
                      onChange={(e) => setPassportFormData({ ...passportFormData, entry_date: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Место</Label>
                    <Input
                      value={passportFormData.location}
                      onChange={(e) => setPassportFormData({ ...passportFormData, location: e.target.value })}
                      placeholder="Где это было?"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Описание</Label>
                    <Textarea
                      value={passportFormData.description}
                      onChange={(e) => setPassportFormData({ ...passportFormData, description: e.target.value })}
                      placeholder="Расскажите об этом моменте..."
                      rows={3}
                    />
                  </div>

                  {/* Photos */}
                  <div className="space-y-2">
                    <Label>Фотографии</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {passportFormData.photos.map((photo, index) => (
                        <div key={index} className="relative">
                          <img
                            src={photo}
                            alt={`Photo ${index + 1}`}
                            className="w-full aspect-square object-cover rounded-lg"
                          />
                          <button
                            onClick={() => removePhoto(index)}
                            className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                      <label className="border-2 border-dashed border-gray-300 rounded-lg aspect-square flex items-center justify-center cursor-pointer hover:border-purple-400 transition-colors">
                        <div className="text-center">
                          <Camera className="w-8 h-8 mx-auto mb-1 text-gray-400" />
                          <p className="text-xs text-gray-500">Добавить</p>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          className="hidden"
                          disabled={uploadingPhoto}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      onClick={() => {
                        setShowPassportDialog(false);
                        setEditingEntry(null);
                        setPassportFormData({
                          title: "",
                          description: "",
                          entry_date: new Date().toISOString().split('T')[0],
                          photos: [],
                          location: "",
                          type: "checkin"
                        });
                      }}
                      variant="outline"
                      className="flex-1"
                    >
                      Отмена
                    </Button>
                    <Button
                      onClick={handlePassportSubmit}
                      disabled={!passportFormData.title || createPassportEntryMutation.isPending}
                      className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                    >
                      {editingEntry ? "Сохранить" : "Добавить"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Entries */}
          {passportEntries.length > 0 ? (
            <div className="grid md:grid-cols-2 gap-6">
              <AnimatePresence>
                {passportEntries.map((entry, index) => {
                  const typeInfo = getTypeInfo(entry.type);
                  
                  return (
                    <motion.div
                      key={entry.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Card className="border-none shadow-xl hover:shadow-2xl transition-all overflow-hidden">
                        {entry.photos && entry.photos.length > 0 && (
                          <div className="aspect-video relative">
                            <img
                              src={entry.photos[0]}
                              alt={entry.title}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-3 right-3 flex gap-2">
                              <Badge className={typeInfo.color}>
                                {typeInfo.icon} {typeInfo.label}
                              </Badge>
                            </div>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleEditEntry(entry)}
                              className="absolute top-3 left-3 bg-white/90 hover:bg-white"
                            >
                              <EditIcon className="w-4 h-4" />
                            </Button>
                          </div>
                        )}
                        
                        <CardContent className="p-6">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h3 className="text-xl font-bold mb-1">{entry.title}</h3>
                              <p className="text-sm text-gray-500">
                                {format(new Date(entry.entry_date), "d MMMM yyyy", { locale: ru })}
                              </p>
                            </div>
                            <div className="flex gap-2">
                              {!entry.photos?.length && (
                                <div className="text-3xl">{typeInfo.icon}</div>
                              )}
                              {!entry.photos?.length && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleEditEntry(entry)}
                                >
                                  <EditIcon className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </div>

                          {entry.description && (
                            <p className="text-gray-700 mb-3">{entry.description}</p>
                          )}

                          {entry.location && (
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <MapPin className="w-4 h-4" />
                              {entry.location}
                            </div>
                          )}

                          {entry.stamps && entry.stamps.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {entry.stamps.map((stamp, idx) => (
                                <Badge key={idx} variant="outline" className="bg-yellow-50">
                                  ✓ {stamp}
                                </Badge>
                              ))}
                            </div>
                          )}

                          {entry.photos && entry.photos.length > 1 && (
                            <div className="mt-3 grid grid-cols-3 gap-2">
                              {entry.photos.slice(1, 4).map((photo, idx) => (
                                <img
                                  key={idx}
                                  src={photo}
                                  alt={`${entry.title} ${idx + 2}`}
                                  className="w-full aspect-square object-cover rounded-lg"
                                />
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          ) : (
            <Card className="border-none shadow-xl p-12 text-center">
              <BookOpen className="w-16 h-16 mx-auto mb-4 text-purple-500" />
              <h2 className="text-2xl font-bold mb-2">Начните заполнять ваш Love Passport</h2>
              <p className="text-gray-600 mb-4">
                Сохраняйте важные моменты вашей жизни вместе
              </p>
            </Card>
          )}

          {/* Map Section */}
          {uniqueLocations.length > 0 && (
            <Card className="border-none shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapIcon className="w-5 h-5 text-blue-500" />
                  Карта ваших мест
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {uniqueLocations.map((loc, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-blue-50 rounded-xl">
                      <div className="flex items-center gap-3">
                        <MapPin className="w-5 h-5 text-blue-500" />
                        <div>
                          <p className="font-semibold">{loc.location}</p>
                          <p className="text-sm text-gray-600">{loc.entries} записей</p>
                        </div>
                      </div>
                      <Badge className="bg-blue-100 text-blue-700">
                        📍 Чекин
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Timeline Tab */}
        <TabsContent value="timeline" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Calendar className="w-6 h-6 text-pink-500" />
              Наша история
            </h2>
            <Button
              onClick={() => navigate(createPageUrl("AddMemory"))}
              size="sm"
              variant="outline"
            >
              <Plus className="w-4 h-4 mr-2" />
              Добавить
            </Button>
          </div>

          {timeline.length > 0 ? (
            <div className="space-y-6">
              {timeline.map((event, index) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex gap-4"
                >
                  <div className="flex flex-col items-center">
                    <div className="w-3 h-3 bg-pink-500 rounded-full" />
                    {index < timeline.length - 1 && (
                      <div className="w-0.5 flex-1 bg-pink-200 my-2" />
                    )}
                  </div>
                  
                  <div className="flex-1 pb-6">
                    <Card className="border-none shadow-lg">
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <h3 className="font-semibold text-lg">{event.title}</h3>
                            <p className="text-sm text-gray-500">
                              {format(new Date(event.event_date), "d MMMM yyyy", { locale: ru })}
                            </p>
                          </div>
                          {event.type && (
                            <Badge variant="secondary" className="bg-pink-100 text-pink-700">
                              {event.type}
                            </Badge>
                          )}
                        </div>
                        
                        {event.description && (
                          <p className="text-gray-700 mb-3">{event.description}</p>
                        )}
                        
                        {event.location && (
                          <p className="text-sm text-gray-600 flex items-center gap-1 mb-3">
                            <MapPin className="w-4 h-4" />
                            {event.location}
                          </p>
                        )}
                        
                        {event.photos && event.photos.length > 0 && (
                          <div className="grid grid-cols-3 gap-2">
                            {event.photos.map((photo, idx) => (
                              <img
                                key={idx}
                                src={photo}
                                alt={`Memory ${idx + 1}`}
                                className="w-full aspect-square object-cover rounded-lg"
                              />
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <Card className="border-none shadow-xl p-12 text-center">
              <Calendar className="w-16 h-16 mx-auto mb-4 text-pink-500" />
              <h2 className="text-2xl font-bold mb-2">Начните записывать вашу историю</h2>
              <p className="text-gray-600">
                Добавляйте важные моменты вашей совместной жизни
              </p>
            </Card>
          )}
        </TabsContent>

        {/* Goals Tab */}
        <TabsContent value="goals" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold flex items-center gap-3">
                <Target className="w-7 h-7 text-purple-500" />
                Совместные мечты
              </h2>
              <p className="text-gray-600 mt-1">
                {activeGoals.length} активных • {completedGoals.length} достигнуто
              </p>
            </div>
            
            <Dialog open={showGoalDialog} onOpenChange={setShowGoalDialog}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600">
                  <Plus className="w-4 h-4 mr-2" />
                  Новая мечта
                </Button>
              </DialogTrigger>
              
              <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Создать совместную мечту</DialogTitle>
                </DialogHeader>
                
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Название мечты</Label>
                    <Input
                      value={goalFormData.title}
                      onChange={(e) => setGoalFormData({ ...goalFormData, title: e.target.value })}
                      placeholder="Например: Отпуск в Париже"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Описание</Label>
                    <Textarea
                      value={goalFormData.description}
                      onChange={(e) => setGoalFormData({ ...goalFormData, description: e.target.value })}
                      placeholder="Расскажите о вашей мечте..."
                      rows={3}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Фото мечты</Label>
                    {goalFormData.image_url ? (
                      <div className="relative">
                        <img
                          src={goalFormData.image_url}
                          alt="Dream"
                          className="w-full aspect-video object-cover rounded-lg"
                        />
                        <button
                          onClick={() => setGoalFormData({ ...goalFormData, image_url: "" })}
                          className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full hover:bg-red-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-gray-300 rounded-lg aspect-video flex items-center justify-center cursor-pointer hover:border-purple-400 transition-colors">
                        <div className="text-center">
                          <Camera className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                          <p className="text-sm text-gray-500">Загрузить фото</p>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleGoalPhotoUpload}
                          className="hidden"
                          disabled={uploadingPhoto}
                        />
                      </label>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Целевая сумма (₽)</Label>
                      <Input
                        type="number"
                        value={goalFormData.target_amount}
                        onChange={(e) => setGoalFormData({ ...goalFormData, target_amount: e.target.value })}
                        placeholder="100000"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Дедлайн</Label>
                      <Input
                        type="date"
                        value={goalFormData.deadline}
                        onChange={(e) => setGoalFormData({ ...goalFormData, deadline: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Видимость</Label>
                    <Select value={goalFormData.visibility} onValueChange={(value) => setGoalFormData({ ...goalFormData, visibility: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {VISIBILITY_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            <div className="flex items-center gap-2">
                              <option.icon className={`w-4 h-4 ${option.color}`} />
                              {option.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      onClick={() => setShowGoalDialog(false)}
                      variant="outline"
                      className="flex-1"
                    >
                      Отмена
                    </Button>
                    <Button
                      onClick={handleGoalSubmit}
                      disabled={!goalFormData.title || !goalFormData.target_amount || createGoalMutation.isPending}
                      className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                    >
                      Создать
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Active Goals */}
          {activeGoals.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-xl font-semibold">Активные мечты</h3>
              <div className="grid md:grid-cols-2 gap-6">
                <AnimatePresence>
                  {activeGoals.map((goal, index) => {
                    const progress = getProgress(goal);
                    const visibilityInfo = getVisibilityInfo(goal.visibility);
                    
                    return (
                      <motion.div
                        key={goal.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <Card className="border-none shadow-xl hover:shadow-2xl transition-all overflow-hidden">
                          {goal.image_url && (
                            <div className="aspect-video relative">
                              <img
                                src={goal.image_url}
                                alt={goal.title}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute top-3 right-3">
                                <Badge className={`${visibilityInfo.color} bg-white/90 backdrop-blur`}>
                                  <visibilityInfo.icon className="w-3 h-3 mr-1" />
                                  {visibilityInfo.label}
                                </Badge>
                              </div>
                            </div>
                          )}
                          
                          <CardContent className="p-6 space-y-4">
                            <div>
                              <h3 className="text-xl font-bold mb-2">{goal.title}</h3>
                              {goal.description && (
                                <p className="text-gray-700 text-sm">{goal.description}</p>
                              )}
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-600">Прогресс</span>
                                <span className="font-semibold">
                                  {goal.current_amount?.toFixed(0) || 0} / {goal.target_amount?.toFixed(0)} ₽
                                </span>
                              </div>
                              <Progress value={progress} className="h-3" />
                              <p className="text-xs text-gray-500">
                                {progress.toFixed(0)}% достигнуто • Осталось {(goal.target_amount - goal.current_amount).toFixed(0)} ₽
                              </p>
                            </div>

                            {goal.deadline && (
                              <div className="text-sm text-gray-600">
                                ⏰ До {new Date(goal.deadline).toLocaleDateString('ru-RU')}
                              </div>
                            )}

                            <div className="flex items-center gap-2">
                              <Input
                                type="number"
                                placeholder="Добавить сумму"
                                className="flex-1"
                                onKeyPress={(e) => {
                                  if (e.key === 'Enter' && e.target.value) {
                                    addAmountMutation.mutate({ goalId: goal.id, amount: e.target.value });
                                    e.target.value = "";
                                  }
                                }}
                              />
                              <Button
                                size="sm"
                                onClick={(e) => {
                                  const input = e.target.closest('.flex').querySelector('input');
                                  if (input.value) {
                                    addAmountMutation.mutate({ goalId: goal.id, amount: input.value });
                                    input.value = "";
                                  }
                                }}
                                className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
                              >
                                <Plus className="w-4 h-4" />
                              </Button>
                            </div>

                            {goal.visibility !== "private" && (
                              <Button
                                onClick={() => setSelectedGoal(goal)}
                                variant="outline"
                                className="w-full border-purple-200 text-purple-600 hover:bg-purple-50"
                              >
                                <Heart className="w-4 h-4 mr-2" />
                                Поддержать мечту
                              </Button>
                            )}
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Completed Goals */}
          {completedGoals.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-xl font-semibold">Достигнутые мечты</h3>
              <div className="grid md:grid-cols-3 gap-4">
                {completedGoals.map((goal) => (
                  <Card key={goal.id} className="border-none shadow-md bg-green-50">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <Check className="w-6 h-6 text-green-600 flex-shrink-0 mt-1" />
                        <div className="flex-1">
                          <h3 className="font-semibold mb-1">{goal.title}</h3>
                          <Badge className="bg-green-100 text-green-700">
                            Достигнуто {goal.completed_at ? new Date(goal.completed_at).toLocaleDateString('ru-RU') : ''}
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {sharedGoals.length === 0 && (
            <Card className="border-none shadow-xl p-12 text-center">
              <Target className="w-16 h-16 mx-auto mb-4 text-purple-500" />
              <h2 className="text-2xl font-bold mb-2">Начните копить на мечту</h2>
              <p className="text-gray-600 mb-4">
                Создавайте совместные цели и достигайте их вместе!
              </p>
            </Card>
          )}

          {/* Donation Dialog */}
          <Dialog open={!!selectedGoal} onOpenChange={(open) => !open && setSelectedGoal(null)}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Поддержать мечту</DialogTitle>
              </DialogHeader>
              
              {selectedGoal && (
                <div className="space-y-4">
                  <div className="bg-purple-50 rounded-lg p-4">
                    <h3 className="font-semibold mb-1">{selectedGoal.title}</h3>
                    <p className="text-sm text-gray-600">
                      {selectedGoal.current_amount} / {selectedGoal.target_amount} ₽
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>Сумма (₽)</Label>
                    <Input
                      type="number"
                      value={donationAmount}
                      onChange={(e) => setDonationAmount(e.target.value)}
                      placeholder="1000"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Сообщение</Label>
                    <Textarea
                      value={donationMessage}
                      onChange={(e) => setDonationMessage(e.target.value)}
                      placeholder="В отпуск от нас! 🔥"
                      rows={3}
                    />
                  </div>

                  {donations.length > 0 && (
                    <div className="bg-gray-50 rounded-lg p-4">
                      <h4 className="font-semibold mb-2 text-sm">Уже поддержали:</h4>
                      <div className="space-y-2">
                        {donations.slice(0, 3).map((donation, idx) => (
                          <div key={idx} className="text-sm">
                            <span className="font-medium">+{donation.amount} ₽</span>
                            {donation.message && <p className="text-gray-600 italic">"{donation.message}"</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button
                      onClick={() => {
                        setSelectedGoal(null);
                        setDonationAmount("");
                        setDonationMessage("");
                      }}
                      variant="outline"
                      className="flex-1"
                    >
                      Отмена
                    </Button>
                    <Button
                      onClick={() => {
                        if (donationAmount) {
                          makeDonationMutation.mutate({
                            goalId: selectedGoal.id,
                            amount: donationAmount,
                            message: donationMessage
                          });
                        }
                      }}
                      disabled={!donationAmount || makeDonationMutation.isPending}
                      className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                    >
                      <DollarSign className="w-4 h-4 mr-2" />
                      Поддержать
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* Friends Tab */}
        <TabsContent value="friends" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Users className="w-6 h-6 text-blue-500" />
                Друзья
              </h2>
              <p className="text-gray-600 mt-1">
                Другие пары из вашего круга общения
              </p>
            </div>
            <Button onClick={() => navigate(createPageUrl("CoupleSearch"))}>
              <Search className="w-4 h-4 mr-2" />
              Найти пары
            </Button>
          </div>

          <iframe
            src={createPageUrl("Friends")}
            className="w-full h-[600px] rounded-xl border-none shadow-xl"
            title="Friends"
          />
        </TabsContent>

        {/* Trophies Tab */}
        <TabsContent value="trophies" className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Award className="w-6 h-6 text-yellow-500" />
              Love Trophies
            </h2>
            <p className="text-gray-600 mt-1">{trophies.length} трофеев получено</p>
          </div>

          {trophies.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {trophies.map((trophy, index) => (
                <motion.div
                  key={trophy.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.05 }}
                  className="text-center p-4 rounded-xl bg-gradient-to-br from-yellow-50 to-orange-50 border-2 border-yellow-200"
                >
                  <div className="text-5xl mb-2">{trophy.icon || "🏆"}</div>
                  <h3 className="font-semibold mb-1">{trophy.title}</h3>
                  {trophy.description && (
                    <p className="text-xs text-gray-600 mb-2">{trophy.description}</p>
                  )}
                  <Badge className="bg-yellow-400 text-yellow-900">
                    {trophy.rarity === "legendary" ? "⭐ Легендарный" :
                     trophy.rarity === "epic" ? "💎 Эпический" :
                     trophy.rarity === "rare" ? "🔷 Редкий" : "✨ Обычный"}
                  </Badge>
                </motion.div>
              ))}
            </div>
          ) : (
            <Card className="border-none shadow-xl p-12 text-center">
              <Award className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <h3 className="text-xl font-bold mb-2">Пока нет трофеев</h3>
              <p className="text-gray-600">
                Выполняйте квесты и достигайте вех, чтобы получить редкие трофеи
              </p>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
