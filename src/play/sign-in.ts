import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { authenticationPath } from "../domain/application";
import { playPath } from "../domain/origins";

/** Sends a signed-out player to Glint sign-in, returning to their current path. */
export function useSignIn() {
  const navigate = useNavigate(),
    location = useLocation();
  return useCallback(
    () =>
      navigate(
        authenticationPath(playPath("/sign-in"), "foundry", location.pathname + location.search)
      ),
    [navigate, location]
  );
}
