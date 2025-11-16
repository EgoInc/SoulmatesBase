import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Heart, Mail, Send } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useMutation } from "@tanstack/react-query";

export default function Footer() {
  const [activeTab, setActiveTab] = useState(null);
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: ""
  });
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const submitContactMutation = useMutation({
    mutationFn: async () => {
      const user = await base44.auth.me().catch(() => null);
      
      await base44.entities.SupportTicket.create({
        user_id: user?.id || "guest",
        category: "general",
        subject: contactForm.subject,
        description: contactForm.message,
        status: "open",
        metadata: {
          name: contactForm.name,
          email: contactForm.email,
          source: "contact_form"
        }
      });

      await base44.integrations.Core.SendEmail({
        to: "info@mysoulmates.space",
        subject: `Обратная связь: ${contactForm.subject}`,
        body: `
Имя: ${contactForm.name}
Email: ${contactForm.email}

Сообщение:
${contactForm.message}
        `
      });
    },
    onSuccess: () => {
      setSubmitSuccess(true);
      setContactForm({ name: "", email: "", subject: "", message: "" });
      setTimeout(() => {
        setSubmitSuccess(false);
        setActiveTab(null);
      }, 3000);
    }
  });

  const handleSubmitContact = (e) => {
    e.preventDefault();
    submitContactMutation.mutate();
  };

  return (
    <>
      <footer className="bg-white/80 backdrop-blur-lg border-t border-pink-100 mt-12">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-pink-500 to-purple-500 rounded-full flex items-center justify-center">
                <Heart className="w-5 h-5 text-white fill-white" />
              </div>
              <span className="text-lg font-bold bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent">
                Soulmates
              </span>
            </div>

            <div className="flex items-center gap-6 flex-wrap justify-center">
              <button
                onClick={() => setActiveTab("about")}
                className="text-gray-600 hover:text-pink-600 transition-colors font-medium"
              >
                About Us
              </button>
              <button
                onClick={() => setActiveTab("privacy")}
                className="text-gray-600 hover:text-pink-600 transition-colors font-medium"
              >
                Privacy Policy
              </button>
              <button
                onClick={() => setActiveTab("contact")}
                className="text-gray-600 hover:text-pink-600 transition-colors font-medium"
              >
                Contact Us
              </button>
            </div>

            <p className="text-sm text-gray-500">
              © 2025 Soulmates. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* About Us Dialog */}
      <Dialog open={activeTab === "about"} onOpenChange={(open) => !open && setActiveTab(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-2xl">
              <Heart className="w-6 h-6 text-pink-600" />
              О нас
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-gray-700">
            <p className="text-lg font-medium text-pink-600">
              Мы создаем пространство, где любовь растет и крепнет 💕
            </p>
            
            <p>
              <strong>Soulmates</strong> — это уникальная платформа для пар, которая помогает не только найти свою вторую половинку, 
              но и построить крепкие, счастливые отношения.
            </p>

            <div className="space-y-3">
              <h3 className="font-semibold text-lg text-purple-600">Наша миссия:</h3>
              <ul className="space-y-2 list-disc list-inside">
                <li>Помогать парам укреплять отношения через совместные активности и квесты</li>
                <li>Предоставлять доступ к профессиональным коучам по отношениям</li>
                <li>Создавать инструменты для общения, планирования и совместного роста</li>
                <li>Делать процесс построения отношений увлекательным и осознанным</li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold text-lg text-purple-600">Что мы предлагаем:</h3>
              <ul className="space-y-2 list-disc list-inside">
                <li>🎯 Еженедельные квесты для укрепления связи</li>
                <li>💬 Приватные чаты для пар с AI-помощником</li>
                <li>🎓 Профессиональные коучи по отношениям</li>
                <li>📖 Love Passport — ваша цифровая книга воспоминаний</li>
                <li>🏆 Система достижений и геймификация отношений</li>
                <li>💰 Совместные финансовые цели</li>
              </ul>
            </div>

            <p className="text-center italic text-purple-600 pt-4">
              "Любовь — это не просто чувство, это ежедневный выбор и работа вместе" 💜
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Privacy Policy Dialog */}
      <Dialog open={activeTab === "privacy"} onOpenChange={(open) => !open && setActiveTab(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl">Privacy Policy</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-gray-700">
            <p className="text-xs text-gray-500">Последнее обновление: 15 января 2025</p>

            <section className="space-y-2">
              <h3 className="font-semibold text-base text-purple-600">1. Сбор информации</h3>
              <p>
                Мы собираем информацию, которую вы предоставляете при регистрации и использовании сервиса:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Личные данные (имя, email, возраст, фото)</li>
                <li>Информация о вашей паре и отношениях</li>
                <li>Сообщения и контент, создаваемый в приложении</li>
                <li>Данные об использовании сервиса (логи, аналитика)</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="font-semibold text-base text-purple-600">2. Использование данных</h3>
              <p>Мы используем вашу информацию для:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Предоставления и улучшения наших услуг</li>
                <li>Персонализации контента и рекомендаций</li>
                <li>Обеспечения безопасности платформы</li>
                <li>Коммуникации с вами по важным вопросам</li>
                <li>Аналитики и улучшения пользовательского опыта</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="font-semibold text-base text-purple-600">3. Защита данных</h3>
              <p>
                Мы применяем современные технологии шифрования и защиты данных. 
                Ваши персональные сообщения, фотографии и конфиденциальная информация защищены 
                и не передаются третьим лицам без вашего согласия.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="font-semibold text-base text-purple-600">4. Cookies и трекинг</h3>
              <p>
                Мы используем cookies для улучшения работы сайта, аналитики и персонализации. 
                Вы можете управлять настройками cookies в вашем браузере.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="font-semibold text-base text-purple-600">5. Передача данных третьим лицам</h3>
              <p>
                Мы не продаем и не передаем ваши персональные данные третьим лицам, 
                за исключением случаев:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>С вашего явного согласия</li>
                <li>Для предоставления услуг (например, платежные системы)</li>
                <li>По требованию закона или государственных органов</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="font-semibold text-base text-purple-600">6. Ваши права</h3>
              <p>Вы имеете право:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Получить доступ к своим данным</li>
                <li>Исправить или удалить свои данные</li>
                <li>Экспортировать свои данные</li>
                <li>Отозвать согласие на обработку данных</li>
                <li>Подать жалобу в надзорный орган</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="font-semibold text-base text-purple-600">7. Контакты</h3>
              <p>
                По вопросам конфиденциальности обращайтесь: 
                <a href="mailto:info@mysoulmates.space" className="text-pink-600 hover:underline ml-1">
                  info@mysoulmates.space
                </a>
              </p>
            </section>
          </div>
        </DialogContent>
      </Dialog>

      {/* Contact Us Dialog */}
      <Dialog open={activeTab === "contact"} onOpenChange={(open) => !open && setActiveTab(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-2xl">
              <Mail className="w-6 h-6 text-pink-600" />
              Свяжитесь с нами
            </DialogTitle>
          </DialogHeader>

          {submitSuccess ? (
            <div className="text-center py-8 space-y-3">
              <div className="w-16 h-16 mx-auto bg-green-100 rounded-full flex items-center justify-center">
                <Send className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold text-green-600">Спасибо!</h3>
              <p className="text-gray-600">Ваше сообщение отправлено. Мы ответим в ближайшее время.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmitContact} className="space-y-4">
              <div className="space-y-2">
                <Label>Ваше имя *</Label>
                <Input
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  placeholder="Введите ваше имя"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  placeholder="your@email.com"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Тема обращения *</Label>
                <Input
                  value={contactForm.subject}
                  onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                  placeholder="О чем хотите рассказать?"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Сообщение *</Label>
                <Textarea
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  placeholder="Опишите ваш вопрос или предложение..."
                  rows={5}
                  required
                />
              </div>

              <Button
                type="submit"
                disabled={submitContactMutation.isPending}
                className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
              >
                {submitContactMutation.isPending ? (
                  "Отправка..."
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Отправить сообщение
                  </>
                )}
              </Button>

              <div className="pt-4 border-t text-center">
                <p className="text-sm text-gray-600 mb-2">Или напишите нам напрямую:</p>
                <a
                  href="mailto:info@mysoulmates.space"
                  className="text-pink-600 hover:text-pink-700 font-medium flex items-center justify-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  info@mysoulmates.space
                </a>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}