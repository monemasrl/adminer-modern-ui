#!/usr/bin/env bash
# Stops the local test; the containers and the sample data are removed.
docker stop modern-ui-rw modern-ui-ro modern-ui-slate modern-ui-db
docker network rm modern-ui
