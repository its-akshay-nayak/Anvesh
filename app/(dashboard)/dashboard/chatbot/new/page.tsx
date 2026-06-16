import { ChatbotWizard } from '@/components/chatbot-builder/wizard';

export default function NewChatbotPage() {
  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">Create New Chatbot</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Set up your course AI assistant in a few steps
        </p>
      </div>
      <ChatbotWizard />
    </div>
  );
}
