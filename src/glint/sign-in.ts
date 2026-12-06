import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { authenticationPath } from "../domain/application";
import { glintPath } from "../domain/origins";

/** Sends a signed-out player to Glint sign-in, returning to their current path. */
export function useSignIn() {
  const navigate = useNavigate(),
    location = useLocation();
  return useCallback(
    () =>
      navigate(
        authenticationPath(glintPath("/sign-in"), "foundry", location.pathname + location.search)
      ),
    [navigate, location]
  );
}
