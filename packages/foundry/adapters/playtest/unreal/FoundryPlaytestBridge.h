#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "IWebSocket.h"
#include "FoundryPlaytestBridge.generated.h"

/**
 * Foundry Playtester (Player 0) GameInstanceSubsystem for Unreal Engine.
 * Add "WebSockets" and "Json" to PrivateDependencyModuleNames in your *.Build.cs.
 */
UCLASS()
class UFoundryPlaytestSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;
	virtual void Deinitialize() override;

	/** Override or bind these to expose your game's live state and actions. */
	TFunction<TSharedPtr<FJsonObject>(const FString& Detail)> OnObserve;
	TFunction<TSharedPtr<FJsonObject>(int32 Seed, const FString& StartAt)> OnReset;
	TFunction<TSharedPtr<FJsonObject>(const FString& Action, TSharedPtr<FJsonObject> Params, int32 StepMs)> OnAct;

	FString GameTitle = TEXT("Unreal Game");
	FString RuntimeMode = TEXT("step_realtime");

private:
	void HandleMessage(const FString& RawMessage);
	void SendResult(int32 Id, TSharedPtr<FJsonObject> ResultObj);
	void SendError(int32 Id, const FString& ErrorMessage);
	TSharedPtr<FJsonObject> BuildDefaultObservation() const;

	TSharedPtr<IWebSocket> Socket;
};
