import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Camera, MapPin, Heart, LogOut, Plus, X, ArrowLeft, Info, Send, AlertCircle, Upload, Image as ImageIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Alert,
  AlertDescription,
} from "@/components/ui/alert";

const INTERESTS = [
  "Путешествия", "Кино", "Музыка", "Спорт", "Кулинария", "Искусство",
  "Фотография", "Танцы", "Книги", "Настольные игры", "Йога", "Природа"
];

const ACCOUNT_TYPES = [
  { value: "single", label: "Single" },
  { value: "couple", label: "Couple" },
  { value: "coach", label: "Relationship Coach" }
];

export default function Profile() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [viewingUserId, setViewingUserId] = useState(null);
  const [isOwnProfile, setIsOwnProfile] = useState(true);
  const [partnerIdentifier, setPartnerIdentifier] = useState("");
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteMessage, setInviteMessage] = useState(null);

  const [formData, setFormData] = useState({
    display_name: "",
    age: "",
    gender: "",
    looking_for: "",
    bio: "",
    location: "",
    photos: [],
    interests: [],
    loved: 0,
    account_type: "single"
  });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
      
      const urlParams = new URLSearchParams(window.location.search);
      const userIdParam = urlParams.get('userId');
      
      if (userIdParam && userIdParam !== currentUser.id) {
        setViewingUserId(userIdParam);
        setIsOwnProfile(false);
        setIsEditing(false);
        
        const profiles = await base44.entities.UserProfile.filter({ user_id: userIdParam });
        if (profiles.length > 0) {
          const userProfile = profiles[0];
          setProfile(userProfile);
          setFormData({
            display_name: userProfile.display_name || "",
            age: userProfile.age || "",
            gender: userProfile.gender || "",
            looking_for: userProfile.looking_for || "",
            bio: userProfile.bio || "",
            location: userProfile.location || "",
            photos: userProfile.photos || [],
            interests: userProfile.interests || [],
            loved: userProfile.loved || 0,
            account_type: userProfile.account_type || "single"
          });
        } else {
          setProfile(null);
        }
      } else {
        setIsOwnProfile(true);
        setViewingUserId(null);
        
        const profiles = await base44.entities.UserProfile.filter({ user_id: currentUser.id });
        
        if (profiles.length > 0) {
          const userProfile = profiles[0];
          setProfile(userProfile);
          setFormData({
            display_name: userProfile.display_name || "",
            age: userProfile.age || "",
            gender: userProfile.gender || "",
            looking_for: userProfile.looking_for || "",
            bio: userProfile.bio || "",
            location: userProfile.location || "",
            photos: userProfile.photos || [],
            interests: userProfile.interests || [],
            loved: userProfile.loved || 0,
            account_type: userProfile.account_type || "single"
          });
          setIsEditing(false);
        } else {
          setIsEditing(true);
          setProfile(null);
          setFormData({
            display_name: "",
            age: "",
            gender: "",
            looking_for: "",
            bio: "",
            location: "",
            photos: [],
            interests: [],
            loved: 0,
            account_type: "single"
          });
        }
      }
    } catch (error) {
      console.error("Error loading profile:", error);
      if (error.response?.status === 401) {
        navigate('/login'); 
      }
    }
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploadingPhoto(true);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        uploadedUrls.push(file_url);
      }
      setFormData(prev => ({
        ...prev,
        photos: [...prev.photos, ...uploadedUrls]
      }));
    } catch (error) {
      console.error("Error uploading photos:", error);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhoto = (index) => {
    setFormData(prev => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index)
    }));
  };

  const toggleInterest = (interest) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const handleInvitePartner = async () => {
    if (!partnerIdentifier.trim()) {
      setInviteMessage({ type: "error", text: "Пожалуйста, введите email или ник партнера" });
      return;
    }

    setInviteSending(true);
    setInviteMessage(null);

    try {
      let partnerProfiles = await base44.entities.UserProfile.filter({ 
        display_name: partnerIdentifier.trim() 
      });

      if (partnerProfiles.length === 0) {
        const allUsers = await base44.entities.User.list();
        const userByEmail = allUsers.find(u => u.email?.toLowerCase() === partnerIdentifier.trim().toLowerCase());
        
        if (userByEmail) {
          partnerProfiles = await base44.entities.UserProfile.filter({ user_id: userByEmail.id });
        }
      }

      if (partnerProfiles.length > 0) {
        const partnerProfile = partnerProfiles[0];
        
        if (partnerProfile.status === "in_couple") {
          setInviteMessage({ 
            type: "error", 
            text: "Этот пользователь уже состоит в паре" 
          });
          setInviteSending(false);
          return;
        }

        const newCouple = await base44.entities.Couple.create({
          user1_id: user.id,
          user2_id: partnerProfile.user_id,
          couple_name: `${formData.display_name} и ${partnerProfile.display_name}`,
          status: "pending",
          confirmed_by_user1: true,
          confirmed_by_user2: false
        });

        await base44.entities.UserProfile.update(profile.id, {
          status: "pending_couple",
          couple_id: newCouple.id,
          pending_couple_partner: partnerIdentifier.trim()
        });

        await base44.entities.Message.create({
          match_id: `couple_invite_${newCouple.id}`,
          sender_id: user.id,
          content: `${formData.display_name} приглашает вас создать пару! Перейдите в свой профиль, чтобы принять приглашение.`
        });

        setInviteMessage({ 
          type: "success", 
          text: `Приглашение отправлено ${partnerProfile.display_name}!` 
        });
        
        setTimeout(() => {
          loadProfile();
        }, 2000);
        
      } else {
        const isEmail = partnerIdentifier.includes('@');
        
        if (!isEmail) {
          setInviteMessage({ 
            type: "error", 
            text: "Пользователь не найден. Если вы хотите пригласить кого-то, кто еще не зарегистрирован, введите email адрес." 
          });
          setInviteSending(false);
          return;
        }

        await base44.integrations.Core.SendEmail({
          to: partnerIdentifier.trim(),
          subject: `${formData.display_name} приглашает вас в Soulmates!`,
          body: `Привет!\n\n${formData.display_name} хочет создать пару с вами в приложении Soulmates - платформе для пар.\n\nЗарегистрируйтесь по ссылке: [ссылка на регистрацию]\n\nПосле регистрации вы сможете принять приглашение и начать совместное путешествие!\n\nС любовью,\nКоманда Soulmates ❤️`
        });

        await base44.entities.UserProfile.update(profile.id, {
          pending_couple_partner: partnerIdentifier.trim()
        });

        setInviteMessage({ 
          type: "success", 
          text: `Приглашение отправлено на email ${partnerIdentifier}!` 
        });
      }
    } catch (error) {
      console.error("Error sending invite:", error);
      setInviteMessage({ 
        type: "error", 
        text: "Ошибка при отправке приглашения. Попробуйте снова." 
      });
    } finally {
      setInviteSending(false);
    }
  };

  const handleSave = async () => {
    try {
      const profileData = {
        ...formData,
        user_id: user.id,
        age: parseInt(formData.age),
        loved: parseInt(formData.loved) || 0
      };

      if (profile) {
        await base44.entities.UserProfile.update(profile.id, profileData);
      } else {
        await base44.entities.UserProfile.create(profileData);
      }

      await loadProfile();
      setIsEditing(false);
      
      if (!profile) {
        if (formData.account_type === "couple") {
          // Остаемся на странице профиля для отправки инвайта
        } else if (formData.account_type === "coach") {
          navigate(createPageUrl("CoachOnboarding"));
        } else {
          navigate(createPageUrl("Discover"));
        }
      } else {
        if (formData.account_type === "coach" && profile.account_type !== "coach") {
          navigate(createPageUrl("CoachOnboarding"));
        }
      }
    } catch (error) {
      console.error("Error saving profile:", error);
    }
  };

  const handleLogout = () => {
    base44.auth.logout();
    navigate('/login');
  };

  if (!user || (!profile && (!isOwnProfile || !isEditing))) {
    return <div className="flex items-center justify-center min-h-screen">Загрузка...</div>;
  }

  const showPartnerInvite = isEditing && formData.account_type === "couple" && isOwnProfile;
  const isCoachAccount = formData.account_type === "coach";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {!isOwnProfile && (
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Назад
        </Button>
      )}

      <Card className="overflow-hidden border-none shadow-xl bg-white/90 backdrop-blur">
        <div className="h-32 bg-gradient-to-r from-pink-400 via-purple-400 to-orange-400" />
        
        <CardContent className="px-6 py-8 -mt-16">
          <div className="flex justify-center mb-6">
            <div className="relative">
              {formData.photos.length > 0 ? (
                <img
                  src={formData.photos[0]}
                  alt="Profile"
                  className="w-32 h-32 rounded-full border-4 border-white shadow-xl object-cover"
                />
              ) : (
                <div className="w-32 h-32 rounded-full border-4 border-white shadow-xl bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center">
                  <Camera className="w-12 h-12 text-pink-500" />
                </div>
              )}
              {isEditing && isOwnProfile && (
                <label className="absolute bottom-0 right-0 bg-pink-500 text-white p-2 rounded-full cursor-pointer hover:bg-pink-600 shadow-lg">
                  <Camera className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                    disabled={uploadingPhoto}
                  />
                </label>
              )}
            </div>
          </div>

          {!isEditing ? (
            <div className="space-y-6">
              <div className="text-center">
                <h1 className="text-3xl font-bold text-gray-900">{profile?.display_name}</h1>
                <p className="text-gray-600 flex items-center justify-center gap-2 mt-2">
                  <MapPin className="w-4 h-4" />
                  {profile?.location} • {profile?.age} лет
                </p>
                
                {profile?.loved !== undefined && profile?.loved > 0 && profile?.account_type !== "coach" && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="inline-flex items-center gap-2 mt-3 px-4 py-2 bg-pink-100 rounded-full cursor-help">
                          <Heart className="w-4 h-4 text-pink-600 fill-pink-600" />
                          <span className="text-sm font-semibold text-pink-700">
                            Loved: {profile.loved}
                          </span>
                          <Info className="w-3 h-3 text-pink-500" title="" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="text-sm">Times you had love/romantic/sexual relationships</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>

              {profile?.bio && (
                <div className="bg-pink-50 rounded-xl p-4">
                  <p className="text-gray-700">{profile.bio}</p>
                </div>
              )}

              {profile?.interests && profile.interests.length > 0 && profile?.account_type !== "coach" && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">Интересы</h3>
                  <div className="flex flex-wrap gap-2">
                    {profile.interests.map((interest, index) => (
                      <Badge key={index} variant="secondary" className="bg-pink-100 text-pink-700 hover:bg-pink-200">
                        {interest}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Photo Album */}
              {profile?.photos && profile.photos.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-purple-600" />
                    Фотоальбом ({profile.photos.length})
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {profile.photos.map((photo, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={photo}
                          alt={`Photo ${index + 1}`}
                          className="w-full aspect-square object-cover rounded-xl shadow-md hover:shadow-xl transition-shadow cursor-pointer"
                          onClick={() => window.open(photo, '_blank')}
                        />
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all rounded-xl flex items-center justify-center">
                          <Upload className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isOwnProfile && (
                <div className="flex gap-3">
                  <Button
                    onClick={() => setIsEditing(true)}
                    className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                  >
                    Редактировать профиль
                  </Button>
                  <Button
                    onClick={handleLogout}
                    variant="outline"
                    className="border-pink-200 text-pink-600 hover:bg-pink-50"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Выйти
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Имя</Label>
                  <Input
                    value={formData.display_name}
                    onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                    placeholder="Ваше имя"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Возраст</Label>
                  <Input
                    type="number"
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                    placeholder="Возраст"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Пол</Label>
                  <Select value={formData.gender} onValueChange={(value) => setFormData({ ...formData, gender: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Выберите пол" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Мужской</SelectItem>
                      <SelectItem value="female">Женский</SelectItem>
                      <SelectItem value="other">Другой</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {!isCoachAccount && (
                  <div className="space-y-2">
                    <Label>Ищу</Label>
                    <Select value={formData.looking_for} onValueChange={(value) => setFormData({ ...formData, looking_for: value })}>
                      <SelectTrigger>
                        <SelectValue placeholder="Кого ищете" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Мужчину</SelectItem>
                        <SelectItem value="female">Женщину</SelectItem>
                        <SelectItem value="any">Не важно</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-2 md:col-span-2">
                  <Label>Город</Label>
                  <Input
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="Ваш город"
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label>Статус</Label>
                  <Select 
                    value={formData.account_type} 
                    onValueChange={(value) => setFormData({ ...formData, account_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Выберите статус" />
                    </SelectTrigger>
                    <SelectContent>
                      {ACCOUNT_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {!isCoachAccount && (
                  <div className="space-y-2 md:col-span-2">
                    <TooltipProvider>
                      <div className="flex items-center gap-2">
                        <Label>Loved</Label>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="w-4 h-4 text-gray-400 cursor-help" title="" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="text-sm">Times you had love/romantic/sexual relationships</p>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </TooltipProvider>
                    <Input
                      type="number"
                      min="0"
                      value={formData.loved}
                      onChange={(e) => setFormData({ ...formData, loved: e.target.value })}
                      placeholder="0"
                    />
                  </div>
                )}

                <div className="space-y-2 md:col-span-2">
                  <Label>О себе</Label>
                  <Textarea
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    placeholder="Расскажите о себе..."
                    rows={4}
                  />
                </div>
              </div>

              {/* Partner Invite Section */}
              {showPartnerInvite && (
                <div className="border-2 border-purple-200 rounded-xl p-4 bg-purple-50 space-y-4">
                  <div className="flex items-center gap-2">
                    <Heart className="w-5 h-5 text-purple-600" />
                    <h3 className="font-semibold text-purple-900">Пригласить партнера</h3>
                  </div>
                  
                  <p className="text-sm text-purple-700">
                    Введите ник или email вашего партнера, чтобы создать пару
                  </p>

                  <div className="flex gap-2">
                    <Input
                      value={partnerIdentifier}
                      onChange={(e) => setPartnerIdentifier(e.target.value)}
                      placeholder="Ник или email партнера"
                      className="flex-1"
                    />
                    <Button
                      onClick={handleInvitePartner}
                      disabled={inviteSending || !partnerIdentifier.trim()}
                      className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                    >
                      {inviteSending ? (
                        "Отправка..."
                      ) : (
                        <>
                          <Send className="w-4 h-4 mr-2" />
                          Invite
                        </>
                      )}
                    </Button>
                  </div>

                  {inviteMessage && (
                    <Alert className={inviteMessage.type === "success" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}>
                      <AlertCircle className={`w-4 h-4 ${inviteMessage.type === "success" ? "text-green-600" : "text-red-600"}`} />
                      <AlertDescription className={inviteMessage.type === "success" ? "text-green-800" : "text-red-800"}>
                        {inviteMessage.text}
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}

              {/* Photo Album Upload */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-purple-600" />
                    Фотоальбом ({formData.photos.length})
                  </Label>
                  <label className="cursor-pointer">
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      disabled={uploadingPhoto}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById('multi-photo-upload').click();
                      }}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      {uploadingPhoto ? "Загрузка..." : "Добавить фото"}
                    </Button>
                    <input
                      id="multi-photo-upload"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotoUpload}
                      className="hidden"
                      disabled={uploadingPhoto}
                    />
                  </label>
                </div>

                {formData.photos.length > 0 && (
                  <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                    {formData.photos.map((photo, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={photo}
                          alt={`Photo ${index + 1}`}
                          className="w-full aspect-square object-cover rounded-xl shadow-md"
                        />
                        <button
                          onClick={() => removePhoto(index)}
                          className="absolute top-2 right-2 bg-red-500 text-white p-1.5 rounded-full hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        {index === 0 && (
                          <div className="absolute bottom-2 left-2 bg-pink-500 text-white text-xs px-2 py-1 rounded-full">
                            Главное фото
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-xs text-gray-500">
                  Первое фото будет использовано как главное фото профиля
                </p>
              </div>

              {!isCoachAccount && (
                <div>
                  <Label>Интересы</Label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {INTERESTS.map((interest) => (
                      <Badge
                        key={interest}
                        variant={formData.interests.includes(interest) ? "default" : "outline"}
                        className={`cursor-pointer transition-all ${
                          formData.interests.includes(interest)
                            ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white"
                            : "hover:bg-pink-50"
                        }`}
                        onClick={() => toggleInterest(interest)}
                      >
                        {interest}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  onClick={handleSave}
                  className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                  disabled={!formData.display_name || !formData.age || !formData.gender}
                >
                  Сохранить
                </Button>
                {profile && (
                  <Button
                    onClick={() => {
                      setIsEditing(false);
                      loadProfile();
                    }}
                    variant="outline"
                  >
                    Отмена
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}