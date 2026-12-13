#include "FoundryPlaytestBridge.h"
#include "WebSocketsModule.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"

void UFoundryPlaytestSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);

	if (FPlatformMisc::GetEnvironmentVariable(TEXT("FOUNDRY_PLAYTEST")) != TEXT("1"))
	{
		return;
	}

	FString Url = FPlatformMisc::GetEnvironmentVariable(TEXT("FOUNDRY_PLAYTEST_URL"));
	if (Url.IsEmpty())
	{
		const FString Port = FPlatformMisc::GetEnvironmentVariable(TEXT("FOUNDRY_PLAYTEST_PORT"));
		if (Port.IsEmpty()) return;
		Url = FString::Printf(TEXT("ws://127.0.0.1:%s"), *Port);
	}

	FModuleManager::Get().LoadModuleChecked<FWebSocketsModule>(TEXT("WebSockets"));
	Socket = FWebSocketsModule::Get().CreateWebSocket(Url);
	Socket->OnMessage().AddUObject(this, &UFoundryPlaytestSubsystem::HandleMessage);
	Socket->Connect();
}

void UFoundryPlaytestSubsystem::Deinitialize()
{
	if (Socket.IsValid() && Socket->IsConnected())
	{
		Socket->Close();
	}
	Socket.Reset();
	Super::Deinitialize();
}

void UFoundryPlaytestSubsystem::HandleMessage(const FString& RawMessage)
{
	TSharedPtr<FJsonObject> Req;
	const TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(RawMessage);
	if (!FJsonSerializer::Deserialize(Reader, Req) || !Req.IsValid()) return;

	const int32 Id = Req->GetIntegerField(TEXT("id"));
	const FString Method = Req->GetStringField(TEXT("method"));
	const TSharedPtr<FJsonObject>* ParamsPtr = nullptr;
	Req->TryGetObjectField(TEXT("params"), ParamsPtr);

	if (Method == TEXT("handshake"))
	{
		TSharedPtr<FJsonObject> Res = MakeShared<FJsonObject>();
		Res->SetStringField(TEXT("protocol_version"), TEXT("1.0"));
		Res->SetStringField(TEXT("game_title"), GameTitle);
		Res->SetStringField(TEXT("runtime_mode"), RuntimeMode);
		Res->SetBoolField(TEXT("supports_seed"), true);
		SendResult(Id, Res);
		return;
	}

	if (Method == TEXT("reset"))
	{
		const int32 Seed = ParamsPtr ? (*ParamsPtr)->GetIntegerField(TEXT("seed")) : 0;
		const FString StartAt = ParamsPtr ? (*ParamsPtr)->GetStringField(TEXT("start_at")) : TEXT("gameplay");
		TSharedPtr<FJsonObject> Obs = OnReset ? OnReset(Seed, StartAt) : BuildDefaultObservation();
		TSharedPtr<FJsonObject> Res = MakeShared<FJsonObject>();
		Res->SetBoolField(TEXT("ok"), true);
		Res->SetObjectField(TEXT("observation"), Obs);
		Res->SetArrayField(TEXT("events"), {});
		SendResult(Id, Res);
		return;
	}

	if (Method == TEXT("observe"))
	{
		const FString Detail = ParamsPtr ? (*ParamsPtr)->GetStringField(TEXT("detail")) : TEXT("summary");
		TSharedPtr<FJsonObject> Obs = OnObserve ? OnObserve(Detail) : BuildDefaultObservation();
		TSharedPtr<FJsonObject> Res = MakeShared<FJsonObject>();
		Res->SetBoolField(TEXT("ok"), true);
		Res->SetObjectField(TEXT("observation"), Obs);
		Res->SetArrayField(TEXT("events"), {});
		SendResult(Id, Res);
		return;
	}

	if (Method == TEXT("act"))
	{
		const FString Action = ParamsPtr ? (*ParamsPtr)->GetStringField(TEXT("action")) : TEXT("");
		const int32 StepMs = ParamsPtr ? (*ParamsPtr)->GetIntegerField(TEXT("step_ms")) : 250;
		TSharedPtr<FJsonObject> ActionParams = MakeShared<FJsonObject>();
		if (ParamsPtr && (*ParamsPtr)->HasField(TEXT("params")))
		{
			ActionParams = (*ParamsPtr)->GetObjectField(TEXT("params"));
		}
		if (OnAct)
		{
			SendResult(Id, OnAct(Action, ActionParams, StepMs));
		}
		else
		{
			TSharedPtr<FJsonObject> Res = MakeShared<FJsonObject>();
			Res->SetBoolField(TEXT("ok"), true);
			Res->SetObjectField(TEXT("observation"), BuildDefaultObservation());
			Res->SetArrayField(TEXT("events"), {});
			SendResult(Id, Res);
		}
		return;
	}

	SendError(Id, FString::Printf(TEXT("Unknown method: %s"), *Method));
}

TSharedPtr<FJsonObject> UFoundryPlaytestSubsystem::BuildDefaultObservation() const
{
	TSharedPtr<FJsonObject> Obs = MakeShared<FJsonObject>();
	Obs->SetStringField(TEXT("phase"), TEXT("playing"));
	Obs->SetNumberField(TEXT("turn_or_tick"), GFrameCounter);
	Obs->SetNumberField(TEXT("elapsed_s"), FPlatformTime::Seconds());
	Obs->SetArrayField(TEXT("ui_text"), {});
	Obs->SetObjectField(TEXT("player"), MakeShared<FJsonObject>());
	Obs->SetObjectField(TEXT("world"), MakeShared<FJsonObject>());
	Obs->SetArrayField(TEXT("available_actions"), {});
	Obs->SetObjectField(TEXT("score_or_progress"), MakeShared<FJsonObject>());
	return Obs;
}

void UFoundryPlaytestSubsystem::SendResult(int32 Id, TSharedPtr<FJsonObject> ResultObj)
{
	if (!Socket.IsValid() || !Socket->IsConnected()) return;
	TSharedPtr<FJsonObject> Env = MakeShared<FJsonObject>();
	Env->SetNumberField(TEXT("id"), Id);
	Env->SetObjectField(TEXT("result"), ResultObj);
	FString Out;
	const TSharedRef<TJsonWriter<>> Writer = TJsonWriterFactory<>::Create(&Out);
	FJsonSerializer::Serialize(Env.ToSharedRef(), Writer);
	Socket->Send(Out);
}

void UFoundryPlaytestSubsystem::SendError(int32 Id, const FString& ErrorMessage)
{
	if (!Socket.IsValid() || !Socket->IsConnected()) return;
	TSharedPtr<FJsonObject> Env = MakeShared<FJsonObject>();
	Env->SetNumberField(TEXT("id"), Id);
	TSharedPtr<FJsonObject> Err = MakeShared<FJsonObject>();
	Err->SetStringField(TEXT("message"), ErrorMessage);
	Env->SetObjectField(TEXT("error"), Err);
	FString Out;
	const TSharedRef<TJsonWriter<>> Writer = TJsonWriterFactory<>::Create(&Out);
	FJsonSerializer::Serialize(Env.ToSharedRef(), Writer);
	Socket->Send(Out);
}
